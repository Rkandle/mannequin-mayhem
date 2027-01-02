// ================= WEAPONS: detailed procedural viewmodels (beveled extrusions, lathes, merged per material) =================
function makeEnv() {
  // dark "studio" environment: a few soft boxes so metals read as dark metal with crisp highlights
  const pm = new THREE.PMREMGenerator(renderer),
    s = new THREE.Scene();
  s.background = new THREE.Color(0x0c0e11);
  const mk = (w, h, x, y, z, c, i) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(c).multiplyScalar(i),
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  mk(7, 2.2, 0, 6, 1, 0xfff4fa, 6);
  mk(1.4, 5, -6, 2, 1.5, 0xff4fb8, 4.5);
  mk(1.2, 4, 6, 1.5, -2.5, 0x3ff0ff, 4.5);
  mk(9, 2, 0, -4, 0, 0x2a1a40, 1.4);
  mk(6, 3, 0, 1, -7, 0x6a4aa8, 1.4);
  mk(4, 4, 0, 1, 6, 0x5a3a70, 1.0);
  const t = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return t;
}
wScene.environment = makeEnv();
function roughTex(mid, amt) {
  const [c, g] = mkc(256, 256);
  g.fillStyle = `rgb(${mid},${mid},${mid})`;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const v = Math.random() < 0.55 ? 255 : 60;
    g.strokeStyle = `rgba(${v},${v},${v},${rand(0.05, amt)})`;
    g.lineWidth = rand(0.4, 1.8);
    const x = rand(0, 256),
      y = rand(0, 256);
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + rand(-80, 80), y + rand(-5, 5));
    g.stroke();
  }
  noiseFill(g, 256, 256, 20);
  return T(c, false);
}
function bumpStipple() {
  const [c, g] = mkc(128, 128);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = Math.random() < 0.5 ? 255 : 20;
    g.fillStyle = `rgba(${v},${v},${v},.8)`;
    g.beginPath();
    g.arc(rand(0, 128), rand(0, 128), rand(0.8, 1.7), 0, 6.3);
    g.fill();
  }
  return T(c, false);
}
const sc1 = scratchTex('#a2a6aa', 0.4),
  sc2 = scratchTex('#868a90', 0.33),
  sc3 = scratchTex('#5c6058', 0.3),
  rg1 = roughTex(150, 0.5),
  rg2 = roughTex(170, 0.4);
const polyTex = (() => {
  const [c, g] = mkc(128, 128);
  g.fillStyle = '#47494d';
  g.fillRect(0, 0, 128, 128);
  noiseFill(g, 128, 128, 22);
  return T(c);
})();
const WM = {
  steel: std({
    color: 0xffffff,
    metalness: 0.92,
    roughness: 0.55,
    map: sc1,
    roughnessMap: rg1,
    envMapIntensity: 2.0,
  }),
  gun: std({
    color: 0xffffff,
    metalness: 0.9,
    roughness: 0.62,
    map: sc2,
    roughnessMap: rg1,
    envMapIntensity: 2.0,
  }),
  park: std({
    color: 0xffffff,
    metalness: 0.7,
    roughness: 0.7,
    map: sc3,
    roughnessMap: rg2,
    envMapIntensity: 1.5,
  }),
  black: std({
    color: 0xc8c8c8,
    metalness: 0.5,
    roughness: 0.72,
    map: sc2,
    roughnessMap: rg2,
    envMapIntensity: 1.4,
  }),
  poly: std({
    color: 0x5e6064,
    metalness: 0.05,
    roughness: 0.82,
    map: polyTex,
    bumpMap: bumpStipple(),
    bumpScale: 0.6,
    envMapIntensity: 1.0,
  }),
  rubber: std({ color: 0x151516, roughness: 0.95, envMapIntensity: 0.3 }),
  akwood: std({ map: woodTex('#9a4c1c', '70,25,8'), roughness: 0.5, envMapIntensity: 0.9 }),
  akwoodC: std({ map: woodTex('#9a4c1c', '70,25,8', true), roughness: 0.5, envMapIntensity: 0.9 }),
  walnut: std({ map: woodTex('#7a4824', '40,18,6'), roughness: 0.48, envMapIntensity: 0.9 }),
  walnutC: std({ map: woodTex('#7a4824', '40,18,6', true), roughness: 0.48, envMapIntensity: 0.9 }),
  glove: std({ color: 0x0b0b0e, roughness: 0.42, metalness: 0.08 }),
  gloveKnuckle: std({ color: 0x16161b, roughness: 0.55, metalness: 0.05 }),
  gloveSeam: std({ color: 0x050506, roughness: 0.6 }),
  gloveStrap: std({ color: 0x1b1b21, roughness: 0.5 }),
  gloveSnap: std({ color: 0x8a8f99, roughness: 0.25, metalness: 0.9 }),
  sleeve: std({ color: 0x1e2434, roughness: 0.6, envMapIntensity: 0.8 }),
  lens: std({ color: 0x0c1a22, metalness: 0.9, roughness: 0.05, envMapIntensity: 1.6 }),
  brass: std({ color: 0xb28f40, metalness: 0.9, roughness: 0.34 }),
  shellRed: std({ color: 0x7a2a20, roughness: 0.6 }),
};
// ---------- NEON EDITION: sleek sci-fi energy weapons: dark matte bodies, glowing coils / emitters / energy cells ----------
const matte = (c, r = 0.5, m = 0.5) =>
  std({ color: c, roughness: r, metalness: m, envMapIntensity: 0.9 });
const satin = (c) => std({ color: c, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.5 });
const glowM = (c, k = 2.6) => {
  const m = new THREE.MeshBasicMaterial({
    color: new THREE.Color(c).multiplyScalar(k),
    toneMapped: false,
  });
  m.userData.glow = true;
  return m;
};
const PAL = {
  rifle: {
    c: '#35e6ff',
    body: 0x1d2330,
    body2: 0x141824,
    acc: 0x252f44,
    dark: 0x0b0d14,
    trim: 0x8f9bb8,
    glow: 0x35e6ff,
    glow2: 0xc8fbff,
  },
  ak: {
    c: '#9dff3a',
    body: 0x1e2620,
    body2: 0x141a16,
    acc: 0x27342a,
    dark: 0x0b0e0b,
    trim: 0x93a190,
    glow: 0x9dff3a,
    glow2: 0xefffc0,
  },
  shotgun: {
    c: '#ff7a1f',
    body: 0x262020,
    body2: 0x181414,
    acc: 0x382a24,
    dark: 0x0e0b0b,
    trim: 0xa39690,
    glow: 0xff7a1f,
    glow2: 0xffd9a8,
  },
  pistol: {
    c: '#ff3fb4',
    body: 0x221b2a,
    body2: 0x16111c,
    acc: 0x33263f,
    dark: 0x0d0a12,
    trim: 0x9d90b0,
    glow: 0xff3fb4,
    glow2: 0xffc4ea,
  },
  sniper: {
    c: '#9a6bff',
    body: 0x1c1b2e,
    body2: 0x121120,
    acc: 0x2a2848,
    dark: 0x0a0914,
    trim: 0x9490c0,
    glow: 0x9a6bff,
    glow2: 0xe6dcff,
  },
  gl: {
    c: '#ffd23a',
    body: 0x262318,
    body2: 0x181610,
    acc: 0x363020,
    dark: 0x0e0d08,
    trim: 0xa39e84,
    glow: 0xffd23a,
    glow2: 0xfff4c0,
  },
};
function neonSet(p) {
  const s = {
    park: matte(p.body, 0.42, 0.6),
    gun: matte(p.body2, 0.48, 0.55),
    poly: matte(p.acc, 0.5, 0.4),
    black: matte(p.dark, 0.55, 0.3),
    steel: satin(p.trim),
    rubber: glowM(p.glow),
    brass: glowM(p.glow2, 2.2),
    lens: glowM(p.glow2, 1.6),
    shellRed: matte(p.acc, 0.5, 0.4),
    mag: glowM(p.glow, 1.35),
  };
  s.akwood = s.akwoodC = s.walnut = s.walnutC = matte(p.acc, 0.5, 0.45);
  s.glow = s.rubber;
  s.glow2 = s.brass;
  return s;
}
const NM = {};
for (const k in PAL) NM[k] = neonSet(PAL[k]);
// ---------- geometry toolkit ----------
function weld(geo, deg) {
  const cosT = Math.cos(((deg == null ? 50 : deg) * Math.PI) / 180),
    p = geo.attributes.position.array,
    n = p.length / 9,
    fn = new Float32Array(n * 3),
    un = new Float32Array(n * 3),
    map = new Map(),
    keys = new Array(n * 3);
  for (let t = 0; t < n; t++) {
    const i = t * 9,
      ax = p[i],
      ay = p[i + 1],
      az = p[i + 2],
      ux = p[i + 3] - ax,
      uy = p[i + 4] - ay,
      uz = p[i + 5] - az,
      vx = p[i + 6] - ax,
      vy = p[i + 7] - ay,
      vz = p[i + 8] - az;
    const cx = uy * vz - uz * vy,
      cy = uz * vx - ux * vz,
      cz2 = ux * vy - uy * vx,
      l = Math.hypot(cx, cy, cz2) || 1;
    fn[t * 3] = cx;
    fn[t * 3 + 1] = cy;
    fn[t * 3 + 2] = cz2;
    un[t * 3] = cx / l;
    un[t * 3 + 1] = cy / l;
    un[t * 3 + 2] = cz2 / l;
    for (let k = 0; k < 3; k++) {
      const j = i + k * 3,
        key =
          Math.round(p[j] * 2e4) +
          ',' +
          Math.round(p[j + 1] * 2e4) +
          ',' +
          Math.round(p[j + 2] * 2e4);
      keys[t * 3 + k] = key;
      let a = map.get(key);
      if (!a) map.set(key, (a = []));
      a.push(t);
    }
  }
  const nr = new Float32Array(p.length);
  for (let t = 0; t < n; t++)
    for (let k = 0; k < 3; k++) {
      let sx = 0,
        sy = 0,
        sz = 0;
      const a = map.get(keys[t * 3 + k]);
      for (let q = 0; q < a.length; q++) {
        const u = a[q];
        if (
          un[u * 3] * un[t * 3] + un[u * 3 + 1] * un[t * 3 + 1] + un[u * 3 + 2] * un[t * 3 + 2] >
          cosT
        ) {
          sx += fn[u * 3];
          sy += fn[u * 3 + 1];
          sz += fn[u * 3 + 2];
        }
      }
      const l = Math.hypot(sx, sy, sz) || 1,
        o = t * 9 + k * 3;
      nr[o] = sx / l;
      nr[o + 1] = sy / l;
      nr[o + 2] = sz / l;
    }
  geo.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
  return geo;
}
function boxUV(geo, ku, kv) {
  const p = geo.attributes.position.array,
    uv = new Float32Array((p.length / 3) * 2);
  for (let t = 0; t < p.length / 9; t++) {
    const i = t * 9,
      ux = p[i + 3] - p[i],
      uy = p[i + 4] - p[i + 1],
      uz = p[i + 5] - p[i + 2],
      vx = p[i + 6] - p[i],
      vy = p[i + 7] - p[i + 1],
      vz = p[i + 8] - p[i + 2];
    const nx = Math.abs(uy * vz - uz * vy),
      ny = Math.abs(uz * vx - ux * vz),
      nz = Math.abs(ux * vy - uy * vx);
    for (let k = 0; k < 3; k++) {
      const x = p[i + k * 3],
        y = p[i + k * 3 + 1],
        z = p[i + k * 3 + 2];
      let u, v;
      if (nx >= ny && nx >= nz) {
        u = -z;
        v = y;
      } else if (ny >= nz) {
        u = -z;
        v = x;
      } else {
        u = x;
        v = y;
      }
      uv[(t * 3 + k) * 2] = u * ku;
      uv[(t * 3 + k) * 2 + 1] = v * kv;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
function finish(geo, o, box) {
  if (geo.index) geo = geo.toNonIndexed();
  weld(geo, o.sm);
  if (box) boxUV(geo, o.ku || 3.2, o.kv || 9);
  return geo;
}
function roundPath(pts, r, flip, tgt) {
  const n = pts.length,
    P = pts.map((q) => new THREE.Vector2(flip ? -q[0] : q[0], q[1]));
  for (let i = 0; i < n; i++) {
    const p = P[i],
      a = P[(i + n - 1) % n],
      b = P[(i + 1) % n],
      ra = pts[i][2] != null ? pts[i][2] : r,
      da = a.clone().sub(p),
      db = b.clone().sub(p),
      la = da.length(),
      lb = db.length(),
      d = Math.min(ra, la * 0.45, lb * 0.45);
    if (d < 1e-5) {
      if (i === 0) tgt.moveTo(p.x, p.y);
      else tgt.lineTo(p.x, p.y);
      continue;
    }
    const s = p.clone().add(da.multiplyScalar(d / la)),
      e = p.clone().add(db.multiplyScalar(d / lb));
    if (i === 0) tgt.moveTo(s.x, s.y);
    else tgt.lineTo(s.x, s.y);
    tgt.quadraticCurveTo(p.x, p.y, e.x, e.y);
  }
  tgt.closePath();
  return tgt;
}
// side-profile extrusion: pts are [z,y(,cornerRadius)] in gun space (forward = -z), extruded across x (width w)
function E(pts, w, o = {}) {
  return EH(pts, null, w, o);
}
function EH(pts, holes, w, o = {}) {
  const b = o.b != null ? o.b : 0.0018,
    r = o.r != null ? o.r : 0.004,
    sh = roundPath(pts, r, true, new THREE.Shape());
  if (holes && typeof holes[0][0] === 'number') holes = [holes];
  if (holes)
    for (const h of holes)
      sh.holes.push(roundPath(h, o.hr != null ? o.hr : 0.002, true, new THREE.Path()));
  const d = Math.max(w - 2 * b, 0.0006),
    geo = new THREE.ExtrudeGeometry(sh, {
      depth: d,
      bevelEnabled: b > 0,
      bevelThickness: b,
      bevelSize: b,
      bevelOffset: -b,
      bevelSegments: o.bs || 2,
      curveSegments: o.cs || 4,
    });
  geo.translate(0, 0, -d / 2);
  geo.rotateY(Math.PI / 2);
  return finish(geo, o, true);
}
// cross-section extrusion: pts are [x,y] extruded along z for len
function X(pts, len, o = {}) {
  const b = o.b != null ? o.b : 0.0015,
    r = o.r != null ? o.r : 0.004,
    sh = roundPath(pts, r, false, new THREE.Shape()),
    d = Math.max(len - 2 * b, 0.0006);
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: d,
    bevelEnabled: b > 0,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: -b,
    bevelSegments: 2,
    curveSegments: o.cs || 5,
  });
  geo.translate(0, 0, -d / 2);
  return finish(geo, o, true);
}
// lathe about the gun axis: prof = [[radius, z], ...]
function L(prof, seg = 20, o = {}) {
  let pts = prof.map((q) => new THREE.Vector2(q[0], -q[1]));
  if (pts[0].y > pts[pts.length - 1].y) pts = pts.reverse();
  const geo = new THREE.LatheGeometry(pts, seg, o.ps || 0, o.pl || Math.PI * 2);
  geo.rotateX(-Math.PI / 2);
  return finish(geo, o, false);
}
const CY = (r, z0, z1, seg = 18, o = {}) =>
  L(
    [
      [0, z0],
      [r, z0],
      [r, z1],
      [0, z1],
    ],
    seg,
    Object.assign({ sm: 40 }, o),
  );
const CX = (r, x0, x1, seg = 14) => {
  const g = CY(r, x0, x1, seg);
  g.rotateY(Math.PI / 2);
  return g;
};
const RB = (w, h, d, r, o = {}) =>
  E(
    [
      [d / 2, h / 2],
      [-d / 2, h / 2],
      [-d / 2, -h / 2],
      [d / 2, -h / 2],
    ],
    w,
    Object.assign({ r: r, b: Math.min(r * 0.5, 0.0012), cs: 3 }, o),
  );
const SPH = (r, seg = 10) =>
  finish(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), { sm: 70 }, false);
const TOR = (r, t, a = 16) => finish(new THREE.TorusGeometry(r, t, 7, a), { sm: 70 }, false);
function mergeGeos(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return m;
}
const _m4 = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new V3(),
  _s = new V3();
// geometry builder bound to a group: collects parts per material and flushes merged meshes
function GB(target) {
  const buckets = new Map();
  return {
    a(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc) {
      const g = geo.clone();
      _e.set(rx, ry, rz, 'XYZ');
      _q.setFromEuler(_e);
      if (sc == null) _s.set(1, 1, 1);
      else if (typeof sc === 'number') _s.set(sc, sc, sc);
      else _s.set(sc[0], sc[1], sc[2]);
      _m4.compose(_p.set(x, y, z), _q, _s);
      g.applyMatrix4(_m4);
      let l = buckets.get(mat);
      if (!l) buckets.set(mat, (l = []));
      l.push(g);
      return this;
    },
    done() {
      for (const [mat, l] of buckets) {
        const m = new THREE.Mesh(mergeGeos(l), mat);
        m.frustumCulled = false;
        target.add(m);
      }
      buckets.clear();
    },
  };
}
const meshAt = (g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  g.add(m);
  return m;
};
// Sculpted smooth leather glove. Palm + cuff + sleeve are ONE continuous lofted surface; fingers/thumb are tapered tubes with hemispherical tips;
// all vertices are shared/welded with smooth normals (flatShading off); procedural leather grain / bump / roughness / stitch maps.
const GLOVES = [],
  GL_TAU = Math.PI * 2;
const glRnd = (() => {
  let s = 0x1d2c3b4a;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
})(); // private PRNG: leaves the game's RNG stream untouched
function glBlob(g, W, H, x, y, r, rgb, a) {
  for (const ox of [-W, 0, W])
    for (const oy of [-H, 0, H]) {
      const cx = x + ox,
        cy = y + oy;
      if (cx + r < 0 || cx - r > W || cy + r < 0 || cy - r > H) continue;
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
}
function glTexSet(W, H, o) {
  const [bc, bg] = mkc(W, H),
    [rc, rg] = mkc(W, H),
    [cc, cg] = o.color ? mkc(W, H) : [null, null];
  bg.fillStyle = '#7a7a7a';
  bg.fillRect(0, 0, W, H);
  rg.fillStyle = 'rgb(' + o.rough + ',' + o.rough + ',' + o.rough + ')';
  rg.fillRect(0, 0, W, H);
  if (cg) {
    cg.fillStyle = o.color;
    cg.fillRect(0, 0, W, H);
  }
  const n = Math.round((W * H) / 24);
  for (let i = 0; i < n; i++) {
    const x = glRnd() * W,
      y = glRnd() * H,
      r = 1.3 + glRnd() * 2.1,
      a = 0.14 + glRnd() * 0.22;
    glBlob(bg, W, H, x, y, r, '255,255,255', a);
    glBlob(rg, W, H, x, y, r, '24,24,24', a * 0.8);
    if (cg) glBlob(cg, W, H, x, y, r * 1.1, '74,76,92', a * 0.45);
  }
  bg.strokeStyle = 'rgba(0,0,0,.15)';
  bg.lineWidth = 0.8;
  for (let i = 0; i < n / 14; i++) {
    const x = 8 + glRnd() * (W - 16),
      y = 8 + glRnd() * (H - 16),
      a = glRnd() * 6.28,
      l = 3 + glRnd() * 6;
    bg.beginPath();
    bg.moveTo(x, y);
    bg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    bg.stroke();
  }
  if (o.extra) o.extra(bg, rg, cg);
  return { bump: T(bc, false), rough: T(rc, false), color: cc ? T(cc, true) : null };
}
const GL_LEATHER = glTexSet(256, 256, {
  rough: 146,
  extra: (bg) => {
    bg.fillStyle = 'rgba(0,0,0,.55)';
    bg.fillRect(0, 0, 2, 256);
    bg.fillRect(254, 0, 2, 256);
    bg.fillStyle = 'rgba(255,255,255,.7)';
    for (let y = 2; y < 256; y += 12) {
      bg.fillRect(5, y, 2, 7);
      bg.fillRect(249, y, 2, 7);
    }
  },
});
const GL_CUFFT = glTexSet(512, 128, {
  rough: 150,
  color: '#101015',
  extra: (bg, rg, cg) => {
    for (const y of [16, 108]) {
      bg.fillStyle = 'rgba(0,0,0,.55)';
      bg.fillRect(0, y + 5, 512, 1.6);
      for (let x = 0; x < 512; x += 8) {
        bg.fillStyle = 'rgba(255,255,255,.85)';
        bg.fillRect(x, y, 5, 2.4);
        cg.fillStyle = 'rgba(128,134,158,.9)';
        cg.fillRect(x, y, 5, 2.4);
      }
    }
  },
});
const GL_WEAVE = glTexSet(128, 128, {
  rough: 205,
  extra: (bg) => {
    for (let y = 0; y < 128; y += 4)
      for (let x = 0; x < 128; x += 4) {
        bg.fillStyle = ((x + y) / 4) % 2 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.2)';
        bg.fillRect(x, y, 3, 3);
      }
  },
});
const glPhys = (o) =>
  new THREE.MeshPhysicalMaterial(Object.assign({ flatShading: false, side: THREE.FrontSide }, o));
WM.glove = glPhys({
  color: 0x0b0b0e,
  roughness: 0.95,
  roughnessMap: GL_LEATHER.rough,
  bumpMap: GL_LEATHER.bump,
  bumpScale: 1.3,
  metalness: 0.06,
  sheen: 1,
  sheenColor: new THREE.Color(0x4a5068),
  sheenRoughness: 0.42,
  clearcoat: 0.2,
  clearcoatRoughness: 0.5,
  envMapIntensity: 1.8,
});
WM.gloveCuff = glPhys({
  color: 0xffffff,
  map: GL_CUFFT.color,
  roughness: 0.95,
  roughnessMap: GL_CUFFT.rough,
  bumpMap: GL_CUFFT.bump,
  bumpScale: 1.5,
  metalness: 0.05,
  sheen: 1,
  sheenColor: new THREE.Color(0x4a5068),
  sheenRoughness: 0.45,
  clearcoat: 0.15,
  clearcoatRoughness: 0.55,
  envMapIntensity: 1.7,
});
WM.gloveStrap = glPhys({
  color: 0x24252d,
  roughness: 0.85,
  roughnessMap: GL_LEATHER.rough,
  bumpMap: GL_LEATHER.bump,
  bumpScale: 1.1,
  metalness: 0.05,
  sheen: 1,
  sheenColor: new THREE.Color(0x5a6078),
  sheenRoughness: 0.4,
  envMapIntensity: 1.6,
});
WM.gloveSnap = glPhys({ color: 0x9a9fab, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.6 });
WM.sleeve = glPhys({
  color: 0x1e2434,
  roughness: 0.95,
  roughnessMap: GL_WEAVE.rough,
  bumpMap: GL_WEAVE.bump,
  bumpScale: 0.9,
  metalness: 0,
  sheen: 0.6,
  sheenColor: new THREE.Color(0x3a4666),
  sheenRoughness: 0.6,
  envMapIntensity: 0.9,
});
WM.gloveKnuckle = WM.gloveSeam = WM.glove;
// cardinal Hermite interpolation through [d, a, b, ...] knots (non-uniform spacing)
function glCR(k, d) {
  const n = k.length;
  if (d <= k[0][0]) return k[0].slice(1);
  if (d >= k[n - 1][0]) return k[n - 1].slice(1);
  let i = 0;
  while (i < n - 2 && d > k[i + 1][0]) i++;
  const p0 = k[Math.max(0, i - 1)],
    p1 = k[i],
    p2 = k[i + 1],
    p3 = k[Math.min(n - 1, i + 2)],
    h = p2[0] - p1[0],
    t = (d - p1[0]) / h,
    t2 = t * t,
    t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1,
    h10 = t3 - 2 * t2 + t,
    h01 = -2 * t3 + 3 * t2,
    h11 = t3 - t2;
  return p1.slice(1).map((_, j) => {
    const b = p1[j + 1],
      c = p2[j + 1],
      m1 = ((c - p0[j + 1]) / (p2[0] - p0[0])) * h,
      m2 = ((p3[j + 1] - b) / (p3[0] - p1[0])) * h;
    return h00 * b + h10 * m1 + h01 * c + h11 * m2;
  });
}
function glFrame(cu, L, ref, d) {
  const u = Math.min(1, Math.max(0, d / L)),
    P = cu.getPointAt(u),
    T = cu.getTangentAt(u).normalize(),
    N = ref.clone().addScaledVector(T, -ref.dot(T)).normalize();
  return { P, T, N, B: new V3().crossVectors(T, N) };
}
// loft: swept (super)elliptical cross-sections along a smooth curve; welded rings, optional hemispherical end caps with a single shared pole vertex
function glLoft(o) {
  const cu = o.curve,
    L = cu.getLength(),
    nr = o.nr || 24,
    ex = 2 / (o.exp || 2),
    nc = o.nc || 8,
    pos = [],
    uv = [],
    tris = [],
    rings = [],
    vL = o.vLen || 0.066;
  const ring = (d, F, rx, ry, k, ax) => {
    const base = pos.length / 3,
      C = F.P.clone().addScaledVector(F.T, ax);
    for (let j = 0; j <= nr; j++) {
      const th = (j / nr) * GL_TAU,
        c = Math.cos(th),
        s = Math.sin(th),
        x = Math.sign(c) * Math.pow(Math.abs(c), ex),
        y = Math.sign(s) * Math.pow(Math.abs(s), ex);
      const v = C.clone()
        .addScaledVector(F.N, x * rx * k)
        .addScaledVector(F.B, y * ry * k);
      if (o.disp) {
        const f = o.disp(d, c, s, v);
        if (f !== 1) v.sub(C).multiplyScalar(f).add(C);
      }
      pos.push(v.x, v.y, v.z);
      uv.push(j / nr + (o.seam || 0), (d - (o.v0 || 0)) / vL);
    }
    rings.push({ base, d, C });
    return base;
  };
  const ds = o.ds,
    F0 = glFrame(cu, L, o.ref, ds[0]),
    F1 = glFrame(cu, L, o.ref, ds[ds.length - 1]),
    pr0 = o.prof(ds[0]),
    pr1 = o.prof(ds[ds.length - 1]);
  let tip0 = -1,
    tip1 = -1;
  if (o.cap0 > 0) {
    tip0 = pos.length / 3;
    const t = F0.P.clone().addScaledVector(F0.T, -o.cap0);
    pos.push(t.x, t.y, t.z);
    uv.push(0.5, (ds[0] - o.cap0) / vL);
    for (let k = 1; k < nc; k++) {
      const ph = ((k / nc) * Math.PI) / 2;
      ring(ds[0], F0, pr0[0], pr0[1], Math.sin(ph), -o.cap0 * Math.cos(ph));
    }
  }
  const b0 = rings.length;
  for (const d of ds) {
    const pr = o.prof(d);
    ring(d, glFrame(cu, L, o.ref, d), pr[0], pr[1], 1, 0);
  }
  if (o.cap1 > 0) {
    for (let k = nc - 1; k >= 1; k--) {
      const ph = ((k / nc) * Math.PI) / 2;
      ring(ds[ds.length - 1], F1, pr1[0], pr1[1], Math.sin(ph), o.cap1 * Math.cos(ph));
    }
    tip1 = pos.length / 3;
    const t = F1.P.clone().addScaledVector(F1.T, o.cap1);
    pos.push(t.x, t.y, t.z);
    uv.push(0.5, (ds[ds.length - 1] + o.cap1) / vL);
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i].base,
      c = rings[i + 1].base,
      dm = (rings[i].d + rings[i + 1].d) / 2;
    for (let j = 0; j < nr; j++) {
      tris.push([a + j, c + j, a + j + 1, dm], [a + j + 1, c + j, c + j + 1, dm]);
    }
  }
  if (tip0 >= 0)
    for (let j = 0; j < nr; j++) tris.push([tip0, rings[0].base + j, rings[0].base + j + 1, -1e9]);
  if (tip1 >= 0) {
    const a = rings[rings.length - 1].base;
    for (let j = 0; j < nr; j++) tris.push([a + j, tip1, a + j + 1, 1e9]);
  }
  const geo = new THREE.BufferGeometry(),
    idx = [],
    gr = o.groups || [[1e12, 0]];
  let lo = -2e9;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  for (const [hi, mi] of gr) {
    const st = idx.length;
    for (const t of tris) if (t[3] > lo && t[3] <= hi) idx.push(t[0], t[1], t[2]);
    if (idx.length > st) geo.addGroup(st, idx.length - st, mi);
    lo = hi;
  }
  geo.setIndex(
    pos.length / 3 > 65000
      ? new THREE.Uint32BufferAttribute(idx, 1)
      : new THREE.Uint16BufferAttribute(idx, 1),
  );
  geo.computeVertexNormals();
  const mid = rings[b0 + ((rings.length - b0) >> 1)],
    nA = geo.attributes.normal,
    pA = geo.attributes.position,
    q = mid.base;
  const dot =
    nA.getX(q) * (pA.getX(q) - mid.C.x) +
    nA.getY(q) * (pA.getY(q) - mid.C.y) +
    nA.getZ(q) * (pA.getZ(q) - mid.C.z);
  if (dot < 0) {
    const ia = geo.index.array;
    for (let i = 0; i < ia.length; i += 3) {
      const t = ia[i + 1];
      ia[i + 1] = ia[i + 2];
      ia[i + 2] = t;
    }
    geo.computeVertexNormals();
  }
  for (const r of rings) {
    const a = r.base,
      b = r.base + nr;
    let x = nA.getX(a) + nA.getX(b),
      y = nA.getY(a) + nA.getY(b),
      z = nA.getZ(a) + nA.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    x /= l;
    y /= l;
    z /= l;
    nA.setXYZ(a, x, y, z);
    nA.setXYZ(b, x, y, z);
  }
  nA.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}
const glMesh = (h, geo, mat) => {
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  h.add(m);
  return m;
};
function glFinger(h, pts, r0, ref, o = {}) {
  const cu = new THREE.CatmullRomCurve3(
    pts.map((p) => new V3(...p)),
    false,
    'centripetal',
  );
  cu.arcLengthDivisions = 300;
  const L = cu.getLength(),
    n = Math.max(24, Math.round(L / 0.0013)),
    ds = [];
  for (let i = 0; i <= n; i++) ds.push((L * i) / n);
  const taper = o.taper == null ? 0.27 : o.taper,
    bump = (s, c) => Math.exp(-(((s - c) / 0.05) ** 2));
  const prof = (d) => {
    const s = d / L,
      r =
        r0 *
        (1 - taper * s) *
        (1 + 0.045 * (bump(s, 0.36) + bump(s, 0.68))) *
        (o.base ? 1 + o.base * Math.exp(-((s / 0.3) ** 2)) : 1);
    return [r, r * 0.96];
  };
  return glMesh(
    h,
    glLoft({
      curve: cu,
      ref,
      ds,
      prof,
      nr: 22,
      cap0: r0 * 0.6,
      cap1: prof(L)[0] * 0.95,
      seam: -0.25,
    }),
    WM.glove,
  );
}
// palm -> cuff -> sleeve profile along the arm: [arc length from the knuckle line, half-thickness, half-width]
const GL_PROF = [
  [0, 0.013, 0.046],
  [0.012, 0.0165, 0.045],
  [0.035, 0.0175, 0.041],
  [0.06, 0.0165, 0.034],
  [0.082, 0.0152, 0.0285],
  [0.094, 0.0215, 0.0305],
  [0.125, 0.0285, 0.0315],
  [0.146, 0.0325, 0.0335],
  [0.1535, 0.0345, 0.0345],
  [0.157, 0.0325, 0.0325],
  [0.161, 0.0305, 0.0305],
  [0.2, 0.0315, 0.0315],
  [0.4, 0.0385, 0.0385],
  [0.75, 0.047, 0.047],
];
function glArm(h, palmPts, El, ref, disp, bl = 0.4) {
  const V = (a) => new V3(...a),
    W = V(palmPts[palmPts.length - 1]),
    P1 = V(palmPts[palmPts.length - 2]),
    dirA = El.clone().sub(W).normalize(),
    dirP = W.clone().sub(P1).normalize();
  const Q1 = W.clone().addScaledVector(
      dirP
        .clone()
        .multiplyScalar(1 - bl)
        .addScaledVector(dirA, bl)
        .normalize(),
      0.07,
    ),
    Q2 = Q1.clone().addScaledVector(
      dirA.clone().multiplyScalar(0.8).addScaledVector(dirP, 0.2).normalize(),
      0.15,
    );
  const cu = new THREE.CatmullRomCurve3([...palmPts.map(V), Q1, Q2, El], false, 'centripetal');
  cu.arcLengthDivisions = 700;
  const L = cu.getLength(),
    ds = [];
  for (let d = 0; d < L; d += d < 0.14 ? 0.003 : d < 0.165 ? 0.0015 : 0.02) ds.push(d);
  ds.push(L);
  const prof = (d) => glCR(GL_PROF, d);
  glMesh(
    h,
    glLoft({
      curve: cu,
      ref,
      ds,
      prof,
      nr: 40,
      exp: 2.3,
      cap0: 0.012,
      cap1: 0.02,
      seam: -0.25,
      v0: 0.094,
      vLen: 0.066,
      disp,
      groups: [
        [0.0925, 0],
        [0.1585, 1],
        [1e9, 2],
      ],
    }),
    [WM.glove, WM.gloveCuff, WM.sleeve],
  );
  // leather wrist strap: a rounded welt band that grows out of the cuff surface
  const sd = [];
  for (let d = 0.1125; d <= 0.1295; d += 0.001) sd.push(d);
  sd.push(0.1295);
  const sp = (d) => {
    const [rx, ry] = glCR(GL_PROF, d),
      t = (d - 0.121) / 0.0085,
      off = 0.0018 * Math.sqrt(Math.max(0, 1 - t * t));
    return [rx + off, ry + off];
  };
  glMesh(
    h,
    glLoft({ curve: cu, ref, ds: sd, prof: sp, nr: 40, v0: 0.094, vLen: 0.066 }),
    WM.gloveStrap,
  );
  // press stud on the upper face of the strap
  const F = glFrame(cu, L, ref, 0.121),
    [rx, ry] = sp(0.121);
  let a = F.N.y,
    b = F.B.y;
  const l = Math.hypot(a, b) || 1;
  a /= l;
  b /= l;
  const dir = F.N.clone().multiplyScalar(a).addScaledVector(F.B, b).normalize(),
    sn = F.P.clone()
      .addScaledVector(F.N, a * rx)
      .addScaledVector(F.B, b * ry);
  const snap = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 12, 0, GL_TAU, 0, Math.PI / 2),
    WM.gloveSnap,
  );
  snap.scale.set(0.0052, 0.0021, 0.0052);
  snap.position.copy(sn).addScaledVector(dir, 0.0004);
  snap.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir);
  snap.frustumCulled = false;
  h.add(snap);
}
// right hand wrapped round a pistol grip. G = measured grip box in the hand frame {zf: front face z, zb: back face z, yb: grip bottom y}; mir/side/nf/lift/El allow a mirrored support hand
function rightHand(g, x, y, z, rx = 0, G = { zf: -0.023, zb: 0.022, yb: -0.0365 }) {
  const mir = !!G.mir,
    h = new THREE.Group();
  h.position.set(x, y, z);
  h.rotation.x = rx;
  g.add(h);
  h.userData.glove = true;
  h.userData.side = G.side || 'R';
  GLOVES.push(h);
  h.updateMatrix();
  const X = new V3(mir ? -1 : 1, 0, 0),
    Y = new V3(0, 1, 0),
    El = new V3(...(G.El || [0.14, -0.3, 0.55])).applyMatrix4(h.matrix.clone().invert());
  const sF = G.zf + 0.023,
    sB = G.zb - 0.022,
    dy = G.yb + 0.0485 + (G.lift || 0),
    cl = (v, a, b) => Math.min(b, Math.max(a, v));
  const wz = (z) => z + sF + (sB - sF) * cl((z + 0.023) / 0.045, 0, 1),
    wx = (x) => (x + 0.0035 * cl(x / 0.012, -1, 1)) * (mir ? -1 : 1),
    wp = (q) => [wx(q[0]), q[1] + dy, wz(q[2])];
  glArm(
    h,
    [
      [0.0225, -0.002, 0],
      [0.0225, -0.001, 0.045],
      [0.0225, 0, 0.09],
    ].map(wp),
    El,
    X,
    (d, c, s, p) =>
      d > 0.04
        ? 1
        : 1 +
          0.1 *
            Math.exp(-(((d - 0.006) / 0.014) ** 2)) *
            Math.max(0, c) ** 2 *
            (0.5 + 0.5 * Math.cos((GL_TAU * (p.y - dy - 0.03)) / 0.022)),
  );
  const nf = G.nf || 4;
  for (let i = 4 - nf; i < 4; i++) {
    const yy = 0.03 - i * 0.022,
      r = i === 3 ? 0.0095 : 0.0112,
      L = i === 3 ? 0.8 : 1;
    glFinger(
      h,
      [
        [0.022, yy, 0.016],
        [0.024, yy, 0.004],
        [0.022, yy, -0.026 * L],
        [-0.008 * L, yy, -0.034],
        [-0.026 * L, yy, -0.02],
      ].map(wp),
      r,
      Y,
    );
  }
  glFinger(
    h,
    [
      [0.016, 0.03, 0.07],
      [-0.004, 0.042, 0.052],
      [-0.022, 0.042, 0.03],
      [-0.032, 0.04, 0.004],
      [-0.03, 0.036, -0.022],
    ].map(wp),
    0.0155,
    Y,
    { taper: 0.3 },
  );
  return h;
}
// left hand cradling a round / oval fore-end from below: palm flush under it, fingers sweep up its right side, thumb up its left side. C = {yb: underside y, hw: half width} in the hand frame
function leftHand(g, x, y, z, ry = 0, C = { yb: 0.027, hw: 0.03 }) {
  const h = new THREE.Group();
  h.position.set(x, y, z);
  h.rotation.y = ry;
  g.add(h);
  h.userData.glove = true;
  h.userData.side = 'L';
  GLOVES.push(h);
  h.updateMatrix();
  const Y = new V3(0, 1, 0),
    Zr = new V3(0, 0, 1),
    El = new V3(-0.15, -0.32, 0.55).applyMatrix4(h.matrix.clone().invert());
  const hw = C.hw,
    cy = C.yb + hw,
    yp = C.yb - 0.0135,
    D = Math.PI / 180,
    pt = (rho, deg, zz) => [rho * Math.cos(deg * D), cy + rho * Math.sin(deg * D), zz];
  glArm(
    h,
    [
      [0.012, yp, 0.003],
      [-0.022, yp - 0.003, 0.01],
      [-0.05, yp - 0.012, 0.032],
    ],
    El,
    Y,
    (d, c, s, p) =>
      d > 0.04
        ? 1
        : 1 +
          0.1 *
            Math.exp(-(((d - 0.006) / 0.014) ** 2)) *
            Math.max(0, -c) ** 2 *
            (0.5 + 0.5 * Math.cos((GL_TAU * (p.z + 0.03)) / 0.022)),
    0.85,
  );
  for (let i = 0; i < 4; i++) {
    const zz = -0.03 + i * 0.022,
      r = i === 3 ? 0.0095 : 0.011,
      rho = hw + r * 0.9;
    glFinger(
      h,
      [-105, -80, -48, -14, 22].map((a) => pt(rho, a, zz)),
      r,
      Zr,
    );
  }
  // Support thumb. Base (thenar) is rooted inside the left edge of the palm, then the thumb runs forward (-z) along the upper-left contour of the fore-end,
  // hugging it and curving slightly inward toward the top near the tip. Shorter and thicker than a finger.
  const rT = 0.0152,
    rt = hw + rT * 0.86,
    tl = C.tl == null ? 1 : C.tl;
  glFinger(
    h,
    [
      [-0.0, yp - 0.004, 0.034],
      [-0.03, yp + 0.003, 0.026],
      [-0.041, yp + 0.011, 0.012],
      [rt * Math.cos(-172 * D), cy + rt * Math.sin(-172 * D) + 0.004, -0.01],
      [rt * Math.cos(-168 * D), cy + rt * Math.sin(-168 * D) + 0.006, -0.032 * tl - 0.002],
      [rt * Math.cos(-154 * D) + 0.004, cy + rt * Math.sin(-154 * D) + 0.011, -0.052 * tl - 0.004],
    ],
    rT,
    Y,
    { taper: 0.22, base: 0.3 },
  );
  glFinger(
    h,
    [
      [-0.004, yp - 0.002, 0.03],
      [-0.026, yp + 0.004, 0.012],
      [rt * Math.cos(-172 * D), cy + rt * Math.sin(-172 * D), -0.006],
      [rt * Math.cos(-170 * D), cy + rt * Math.sin(-170 * D) + 0.003, -0.03 * tl - 0.004],
      [rt * Math.cos(-156 * D) + 0.004, cy + rt * Math.sin(-156 * D) + 0.006, -0.052 * tl - 0.004],
    ],
    rT,
    Y,
    { taper: 0.22, base: 0.34 },
  );
  return h;
}
// ---------- shared firearm parts ----------
// curved magazine along a centre line: len down, curve = forward bend at the bottom, wz thickness (z), wx width (x)
function curvedMag(len, curve, wz, wx, up = 0.02, o = {}) {
  const N = 10,
    zc = (t) => -curve * t * t,
    yc = (t) => -len * t,
    f = [],
    b = [];
  f.push([zc(0) - (wz / 2) * 0.92, up]);
  b.push([zc(0) + (wz / 2) * 0.92, up]);
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      k = 1 + (o.flare || 0) * t;
    f.push([zc(t) - (wz / 2) * k, yc(t)]);
    b.push([zc(t) + (wz / 2) * k, yc(t)]);
  }
  return E(f.concat(b.reverse()), wx, { r: o.r || 0.0035, b: 0.0016 });
}
function magRibs(B, mat, len, curve, wz, wx, n, w2) {
  for (let k = 1; k <= n; k++) {
    const t = (k - 0.4) / (n + 0.3),
      zc = -curve * t * t,
      ang = Math.atan((2 * curve * t) / len);
    B.a(RB(wx + 0.0016, 0.0032, wz + 0.0016, 0.0012), mat, 0, -len * t, zc, ang);
  }
}
function tguard(B, mat, zr, zf, yt, h, w) {
  const yb = yt - h;
  B.a(
    EH(
      [
        [zr, yt + 0.004],
        [zr, yb + 0.014],
        [zr - 0.012, yb],
        [zf + 0.016, yb],
        [zf, yb + 0.012],
        [zf, yt + 0.004],
      ],
      [
        [zr - 0.0052, yt - 0.0005],
        [zr - 0.0052, yb + 0.016],
        [zr - 0.0125, yb + 0.0055],
        [zf + 0.0165, yb + 0.0055],
        [zf + 0.0052, yb + 0.014],
        [zf + 0.0052, yt - 0.0005],
      ],
      w,
      { r: 0.004, hr: 0.003, b: 0.0012 },
    ),
    mat,
  );
  return B;
}
function trigger(B, mat, z, yt, h = 0.024) {
  B.a(
    E(
      [
        [z, yt],
        [z - 0.007, yt],
        [z - 0.0125, yt - h],
        [z - 0.006, yt - h],
      ],
      0.0045,
      { r: 0.0015, b: 0.0008 },
    ),
    mat,
  );
  return B;
}
const pin = (B, mat, y, z, r = 0.0026, w = 0.038) => B.a(CX(r, -w / 2, w / 2, 10), mat, 0, y, z);
const screwL = (B, mat, y, z, side) =>
  B.a(CY(0.0028, 0, 0.0012, 8), mat, side * 0.0205, y, z, 0, side > 0 ? Math.PI / 2 : -Math.PI / 2);
const swivel = (B, mat, x, y, z) => {
  B.a(TOR(0.0055, 0.0012, 12), mat, x, y, z, 0, Math.PI / 2, 0);
  B.a(CX(0.0018, x - 0.004, x + 0.004, 8), mat, x, y + 0.006, z);
};
const V = {}; // built viewmodels
function buildRifle() {
  const g = new THREE.Group(),
    P = {},
    B = GB(g),
    { steel, gun, park, black, poly, rubber } = NM.rifle;
  // --- receivers
  B.a(
    E(
      [
        [0.108, 0.044],
        [-0.215, 0.044],
        [-0.215, -0.006],
        [0.108, -0.006],
      ],
      0.034,
      { r: 0.0045 },
    ),
    park,
  ); // upper
  B.a(
    E(
      [
        [0.108, -0.004],
        [-0.145, -0.004],
        [-0.145, -0.03],
        [-0.1, -0.032],
        [-0.1, -0.072],
        [0.006, -0.072],
        [0.006, -0.042],
        [0.034, -0.042],
        [0.034, -0.032],
        [0.108, -0.032],
      ],
      0.034,
      { r: 0.0035 },
    ),
    park,
  ); // lower w/ magwell
  B.a(
    E(
      [
        [0.108, 0.05],
        [0.1, 0.05],
        [0.1, 0.044],
        [0.108, 0.044],
      ],
      0.03,
      { r: 0.001 },
    ),
    park,
  );
  B.a(RB(0.0032, 0.02, 0.075, 0.0025), black, 0.0178, 0.026, -0.03); // ejection port (dark)
  B.a(RB(0.0042, 0.016, 0.06, 0.003), park, 0.0176, 0.0305, -0.03, 0, 0, 0); // dust cover
  B.a(CY(0.0075, 0, 0.016, 12), park, 0.0165, 0.034, 0.056, 0, Math.PI / 2, 0); // forward assist
  B.a(RB(0.005, 0.008, 0.02, 0.002), steel, 0.0175, -0.016, -0.075); // mag release
  B.a(RB(0.003, 0.016, 0.05, 0.0015), gun, -0.0178, -0.014, 0.03); // selector plate
  B.a(
    E(
      [
        [0.04, -0.012],
        [0.012, -0.012],
        [0.014, -0.022],
        [0.036, -0.02],
      ],
      0.005,
      { r: 0.001, b: 0.0008 },
    ),
    steel,
    -0.0205,
    -0.015,
    0.03,
  );
  pin(B, steel, 0.012, 0.082, 0.0024, 0.038);
  pin(B, steel, -0.0125, 0.07, 0.0024, 0.038);
  screwL(B, steel, 0.03, 0.1, 1);
  screwL(B, steel, 0.03, 0.1, -1);
  // --- carry handle with rear aperture + front A-frame sight
  B.a(
    EH(
      [
        [0.098, 0.044],
        [0.092, 0.064],
        [0.082, 0.073],
        [-0.082, 0.073],
        [-0.1, 0.066],
        [-0.108, 0.044],
      ],
      [
        [0.046, 0.05],
        [0.046, 0.064],
        [-0.066, 0.064],
        [-0.066, 0.05],
      ],
      0.02,
      { r: 0.005, hr: 0.003 },
    ),
    park,
  );
  B.a(RB(0.014, 0.012, 0.014, 0.003), park, 0, 0.066, 0.078);
  B.a(
    L(
      [
        [0.0052, 0.056],
        [0.0098, 0.056],
        [0.0098, 0.0445],
        [0.0052, 0.0445],
      ],
      20,
    ),
    black,
    0,
    0.082,
    0,
  );
  B.a(RB(0.007, 0.012, 0.014, 0.002), black, 0, 0.07, 0.05);
  B.a(
    E(
      [
        [-0.472, 0.011],
        [-0.478, 0.062],
        [-0.5, 0.062],
        [-0.506, 0.011],
      ],
      0.016,
      { r: 0.003 },
    ),
    steel,
  );
  B.a(
    E(
      [
        [-0.4885, 0.06],
        [-0.4905, 0.0845],
        [-0.4925, 0.0845],
        [-0.4945, 0.06],
      ],
      0.0032,
      { r: 0.0004, b: 0 },
    ),
    black,
  );
  B.a(CY(0.0128, -0.468, -0.51, 18), steel);
  // --- barrel, ribbed round handguard, flash hider
  B.a(
    L(
      [
        [0.0112, -0.19],
        [0.0112, -0.5],
        [0.0098, -0.52],
        [0.0098, -0.81],
      ],
      14,
    ),
    gun,
  );
  const hp = [[0, -0.215]];
  for (let z = -0.215; z >= -0.462; z -= 0.006) {
    const k = Math.sin(((z + 0.215) * 2 * Math.PI) / 0.03);
    hp.push([0.0305 + 0.0014 * (k > 0.2 ? 1 : k < -0.2 ? 0 : (k + 0.2) / 0.4) * 0.9, z]);
  }
  hp.push([0.0275, -0.465], [0, -0.465]);
  B.a(L(hp, 22), poly);
  B.a(
    L(
      [
        [0.0385, -0.2],
        [0.0385, -0.215],
        [0.0325, -0.218],
        [0.0325, -0.2],
      ],
      22,
    ),
    steel,
  );
  B.a(
    L(
      [
        [0.0355, -0.452],
        [0.0355, -0.462],
        [0.0275, -0.462],
        [0.0275, -0.452],
      ],
      20,
    ),
    gun,
  );
  B.a(
    L(
      [
        [0.0105, -0.8],
        [0.0152, -0.806],
        [0.0155, -0.83],
        [0.0155, -0.862],
        [0.0128, -0.876],
        [0, -0.876],
      ],
      20,
    ),
    black,
  );
  for (let k = 0; k < 3; k++) {
    const a = k * 2.094;
    B.a(
      RB(0.0025, 0.009, 0.024, 0.001),
      rubber,
      Math.sin(a) * 0.0152,
      Math.cos(a) * 0.0152,
      -0.84,
      0,
      0,
      -a,
    );
  }
  // --- buffer tube, stock, grip, guard
  B.a(
    L(
      [
        [0.0185, 0.1],
        [0.0185, 0.31],
        [0.017, 0.345],
      ],
      18,
    ),
    gun,
    0,
    -0.002,
    0,
  );
  B.a(
    E(
      [
        [0.15, 0.022, 0.012],
        [0.3, 0.024, 0.05],
        [0.334, 0.014, 0.014],
        [0.344, -0.054, 0.006],
        [0.322, -0.062, 0.012],
        [0.15, -0.038, 0.03],
      ],
      0.04,
      { r: 0.006 },
    ),
    poly,
  );
  B.a(
    E(
      [
        [0.34, 0.018],
        [0.352, 0.012],
        [0.36, -0.06],
        [0.344, -0.066],
      ],
      0.042,
      { r: 0.003 },
    ),
    rubber,
  );
  B.a(
    E(
      [
        [0.03, -0.03],
        [0.07, -0.03],
        [0.108, -0.118],
        [0.1, -0.141],
        [0.062, -0.141],
        [0.03, -0.06],
      ],
      0.034,
      { r: 0.014, b: 0.0022 },
    ),
    poly,
  );
  B.a(
    E(
      [
        [0.07, -0.125],
        [0.1, -0.125],
        [0.101, -0.14],
        [0.066, -0.14],
      ],
      0.036,
      { r: 0.003 },
    ),
    rubber,
  );
  tguard(B, gun, 0.02, -0.058, -0.03, 0.042, 0.006);
  trigger(B, black, 0.004, -0.03, 0.026);
  swivel(B, steel, 0, -0.036, 0.318);
  B.a(CY(0.012, 0.0, -0.01, 14), steel, 0, -0.002, 0.108);
  B.done();
  // --- magazine group (STANAG)
  P.mag = new THREE.Group();
  P.mag.position.set(0, -0.072, -0.052);
  g.add(P.mag);
  const MB = GB(P.mag);
  MB.a(curvedMag(0.16, 0.028, 0.066, 0.029, 0.036), NM.rifle.mag);
  magRibs(MB, steel, 0.16, 0.028, 0.066, 0.029, 5);
  MB.a(
    E(
      [
        [0.007, -0.16],
        [-0.063, -0.16],
        [-0.063, -0.168],
        [0.007, -0.168],
      ],
      0.031,
      { r: 0.002 },
    ),
    steel,
  );
  MB.done();
  // --- charging handle
  P.chandle = new THREE.Group();
  P.chandle.position.set(0, 0.048, 0.112);
  g.add(P.chandle);
  const CB = GB(P.chandle);
  CB.a(
    E(
      [
        [0.0, 0.0],
        [0.014, 0.0],
        [0.016, -0.006],
        [0.0, -0.006],
      ],
      0.01,
      { r: 0.002, b: 0.0008 },
    ),
    black,
  );
  CB.a(
    E(
      [
        [0.014, 0.0],
        [0.024, 0.0],
        [0.026, -0.004],
        [0.024, 0.006],
        [0.014, 0.006],
      ],
      0.026,
      { r: 0.002, b: 0.001 },
    ),
    black,
  );
  CB.done();
  rightHand(g, 0, -0.13, 0.105, -0.35, { zf: -0.045, zb: 0.005, yb: -0.012 });
  leftHand(g, 0, -0.06, -0.34, 0, { yb: 0.027, hw: 0.03 });
  const mz = new THREE.Object3D();
  mz.position.set(0, 0, -0.89);
  g.add(mz);
  const ej = new THREE.Object3D();
  ej.position.set(0.025, 0.03, -0.02);
  g.add(ej);
  return { g, P, muzzle: mz, eject: ej, sightY: 0.082, rearZ: 0.048, flash: 0.9 };
}
function buildAK() {
  const g = new THREE.Group(),
    P = {},
    B = GB(g),
    { steel, gun, park, black, poly, rubber, akwood, akwoodC } = NM.ak;
  // stamped receiver: body, dust cover with ribs, trunnion, rear tang
  B.a(
    E(
      [
        [0.112, 0.018],
        [-0.262, 0.018],
        [-0.262, -0.03],
        [0.112, -0.03],
      ],
      0.04,
      { r: 0.004 },
    ),
    park,
  );
  B.a(
    X(
      [
        [-0.0205, 0],
        [-0.0205, 0.004],
        [-0.013, 0.0165],
        [0.013, 0.0165],
        [0.0205, 0.004],
        [0.0205, 0],
      ],
      0.365,
      { r: 0.007, b: 0.001 },
    ),
    park,
    0,
    0.018,
    -0.07,
  );
  for (const sx of [-1, 1]) B.a(RB(0.0022, 0.0045, 0.3, 0.001), gun, sx * 0.0075, 0.0345, -0.07);
  B.a(
    E(
      [
        [0.115, 0.022],
        [0.113, -0.026],
        [0.17, -0.019],
        [0.172, 0.016],
      ],
      0.028,
      { r: 0.004 },
    ),
    park,
  );
  B.a(
    E(
      [
        [-0.255, 0.03],
        [-0.262, 0.03],
        [-0.268, -0.03],
        [-0.255, -0.03],
      ],
      0.043,
      { r: 0.003 },
    ),
    steel,
  ); // front trunnion
  B.a(
    E(
      [
        [-0.04, -0.028],
        [-0.13, -0.028],
        [-0.13, -0.034],
        [-0.04, -0.034],
      ],
      0.043,
      { r: 0.002 },
    ),
    gun,
  );
  for (const [z, y] of [
    [0.08, 0.008],
    [0.08, -0.016],
    [-0.1, 0.008],
    [-0.1, -0.018],
    [-0.2, 0.008],
    [-0.2, -0.018],
    [-0.235, 0.0],
  ]) {
    B.a(SPH(0.0021, 7), steel, 0.0207, y, z);
    B.a(SPH(0.0021, 7), steel, -0.0207, y, z);
  }
  B.a(RB(0.0035, 0.016, 0.08, 0.003), black, 0.0207, 0.004, 0.02); // ejection port
  B.a(
    E(
      [
        [0.05, 0.012],
        [-0.05, 0.012],
        [-0.05, 0.004],
        [0.02, 0.0],
      ],
      0.003,
      { r: 0.0015, b: 0.0007 },
    ),
    steel,
    0.0215,
    0,
    0,
  ); // selector lever
  // rear sight (ramp + leaf) and front sight tower
  B.a(
    E(
      [
        [-0.12, 0.0165],
        [-0.24, 0.0165],
        [-0.24, 0.024],
        [-0.205, 0.027],
        [-0.12, 0.027],
      ],
      0.026,
      { r: 0.003 },
    ),
    steel,
  );
  for (const sx of [-1, 1])
    B.a(
      E(
        [
          [-0.135, 0.027],
          [-0.2, 0.0525],
          [-0.2, 0.0655],
          [-0.206, 0.0655],
          [-0.206, 0.0525],
          [-0.129, 0.0265],
        ],
        0.0042,
        { r: 0.0008, b: 0.0005 },
      ),
      steel,
      sx * 0.0048,
      0,
      0,
    );
  B.a(CY(0.013, -0.18, -0.19, 14), steel, 0, 0.0555, 0, 0, 0, 0, [0.5, 0.55, 1]);
  B.a(
    E(
      [
        [-0.615, 0.0],
        [-0.612, 0.056],
        [-0.63, 0.056],
        [-0.635, 0.0],
      ],
      0.012,
      { r: 0.003 },
    ),
    steel,
  );
  B.a(
    E(
      [
        [-0.619, 0.054],
        [-0.62, 0.068],
        [-0.623, 0.068],
        [-0.625, 0.054],
      ],
      0.003,
      { r: 0.0003, b: 0 },
    ),
    black,
  );
  // barrel, gas tube, gas block, slant brake
  B.a(
    L(
      [
        [0.0108, -0.255],
        [0.0108, -0.6],
        [0.0098, -0.625],
        [0.0098, -0.69],
      ],
      14,
    ),
    gun,
    0,
    -0.002,
    0,
  );
  B.a(
    L(
      [
        [0, -0.3],
        [0.0118, -0.3],
        [0.0118, -0.5],
        [0, -0.5],
      ],
      14,
    ),
    gun,
    0,
    0.027,
    0,
  );
  B.a(
    L(
      [
        [0.0155, -0.575],
        [0.0155, -0.612],
        [0.0128, -0.612],
        [0.0128, -0.575],
      ],
      16,
    ),
    steel,
    0,
    0,
    0,
  );
  B.a(
    L(
      [
        [0.0148, -0.66],
        [0.0148, -0.676],
        [0.0112, -0.678],
      ],
      16,
    ),
    steel,
    0,
    -0.002,
    0,
  );
  B.a(
    E(
      [
        [-0.676, 0.0128],
        [-0.745, 0.0128],
        [-0.745, 0.0035],
        [-0.704, -0.0135],
        [-0.676, -0.0135],
      ],
      0.0265,
      { r: 0.002, b: 0.0012 },
    ),
    gun,
    0,
    -0.002,
    0,
  );
  B.a(RB(0.0028, 0.008, 0.02, 0.0012), rubber, 0.0136, 0.002, -0.72);
  B.a(RB(0.0028, 0.008, 0.02, 0.0012), rubber, -0.0136, 0.002, -0.72);
  // wood: upper handguard, lower handguard (with finger swell), retainer cap
  B.a(
    X(
      [
        [-0.0205, 0],
        [-0.0205, 0.006],
        [-0.014, 0.0178],
        [0.014, 0.0178],
        [0.0205, 0.006],
        [0.0205, 0],
      ],
      0.19,
      { r: 0.006, b: 0.001 },
    ),
    akwood,
    0,
    0.012,
    -0.345,
  );
  B.a(
    X(
      [
        [-0.0245, -0.0185],
        [-0.0275, -0.002],
        [-0.0245, 0.0115],
        [-0.0185, 0.0165],
        [0.0185, 0.0165],
        [0.0245, 0.0115],
        [0.0275, -0.002],
        [0.0245, -0.0185],
      ],
      0.205,
      { r: 0.0065, b: 0.0012 },
    ),
    akwood,
    0,
    -0.0138,
    -0.362,
  );
  B.a(
    E(
      [
        [-0.265, -0.03],
        [-0.46, -0.03],
        [-0.46, -0.036],
        [-0.265, -0.036],
      ],
      0.046,
      { r: 0.002, b: 0.0008 },
    ),
    gun,
  );
  B.a(
    E(
      [
        [-0.452, 0.026],
        [-0.464, 0.026],
        [-0.464, -0.034],
        [-0.452, -0.034],
      ],
      0.044,
      { r: 0.003 },
    ),
    steel,
  );
  B.a(
    E(
      [
        [-0.262, 0.03],
        [-0.282, 0.03],
        [-0.282, -0.036],
        [-0.262, -0.036],
      ],
      0.046,
      { r: 0.003 },
    ),
    steel,
  );
  // grip, stock (tapered), butt plate, trigger guard, trigger, hammer pin
  B.a(
    E(
      [
        [0.036, -0.026],
        [0.082, -0.026],
        [0.108, -0.118],
        [0.102, -0.138],
        [0.07, -0.141],
        [0.04, -0.062],
      ],
      0.034,
      { r: 0.012, b: 0.002 },
    ),
    akwood,
  );
  B.a(
    E(
      [
        [0.044, -0.134],
        [0.103, -0.134],
        [0.105, -0.145],
        [0.044, -0.145],
      ],
      0.033,
      { r: 0.003 },
    ),
    steel,
  );
  tguard(B, gun, 0.04, -0.036, -0.03, 0.036, 0.006);
  trigger(B, black, 0.006, -0.03, 0.024);
  B.a(
    E(
      [
        [0.168, 0.022, 0.02],
        [0.24, 0.014, 0.06],
        [0.34, 0.008, 0.07],
        [0.42, 0.004, 0.01],
        [0.426, 0.0, 0.004],
        [0.43, -0.098, 0.004],
        [0.41, -0.106, 0.014],
        [0.34, -0.066, 0.08],
        [0.24, -0.046, 0.06],
        [0.168, -0.036, 0.02],
      ],
      0.036,
      { r: 0.007, b: 0.002 },
    ),
    akwood,
  );
  B.a(
    E(
      [
        [0.424, 0.006],
        [0.436, 0.004],
        [0.44, -0.1],
        [0.43, -0.106],
      ],
      0.042,
      { r: 0.002, b: 0.001 },
    ),
    steel,
  );
  swivel(B, steel, 0, -0.052, 0.415);
  B.a(SPH(0.004, 8), steel, 0, -0.04, -0.455);
  B.done();
  // banana magazine (stamped, ribbed) -> group so the reload can tilt it
  P.mag = new THREE.Group();
  P.mag.position.set(0, -0.03, -0.065);
  g.add(P.mag);
  const MB = GB(P.mag);
  MB.a(curvedMag(0.2, 0.1, 0.068, 0.036, 0.03, { r: 0.004, flare: 0.06 }), gun);
  magRibs(MB, steel, 0.2, 0.1, 0.068, 0.036, 6);
  MB.a(
    E(
      [
        [-0.064, -0.2],
        [-0.136, -0.2],
        [-0.136, -0.208],
        [-0.064, -0.208],
      ],
      0.038,
      { r: 0.002 },
    ),
    steel,
  );
  MB.done();
  P.chandle = new THREE.Group();
  P.chandle.position.set(0.0245, 0.008, -0.02);
  g.add(P.chandle);
  const CB = GB(P.chandle);
  CB.a(
    E(
      [
        [0.018, 0.0],
        [0.0, 0.0],
        [-0.004, 0.014],
        [0.004, 0.018],
        [0.018, 0.01],
      ],
      0.005,
      { r: 0.002, b: 0.001 },
    ),
    steel,
  );
  CB.a(SPH(0.0045, 8), steel, 0.003, 0.018, 0.012);
  CB.done();
  rightHand(g, 0, -0.115, 0.115, -0.3, { zf: -0.052, zb: -0.008, yb: -0.025 });
  leftHand(g, 0, -0.06, -0.37, 0, { yb: 0.024, hw: 0.027 });
  const mz = new THREE.Object3D();
  mz.position.set(0, 0, -0.72);
  g.add(mz);
  const ej = new THREE.Object3D();
  ej.position.set(0.028, 0.018, -0.02);
  g.add(ej);
  return { g, P, muzzle: mz, eject: ej, sightY: 0.062, rearZ: -0.15, flash: 1.0 };
}
function buildShotgun() {
  const g = new THREE.Group(),
    P = {},
    B = GB(g),
    { steel, gun, park, black, poly, rubber, walnut, walnutC, brass } = NM.shotgun;
  // receiver, ejection port, loading gate, safety, slide-release
  B.a(
    E(
      [
        [0.12, 0.036],
        [-0.1, 0.036],
        [-0.118, 0.028],
        [-0.118, -0.026],
        [-0.045, -0.04],
        [0.02, -0.043],
        [0.12, -0.032],
      ],
      0.038,
      { r: 0.006 },
    ),
    gun,
  );
  B.a(RB(0.0032, 0.022, 0.09, 0.003), black, 0.0195, 0.012, -0.045);
  B.a(RB(0.0034, 0.02, 0.05, 0.003), steel, -0.0195, -0.026, -0.04);
  B.a(RB(0.006, 0.008, 0.02, 0.002), black, 0, -0.044, 0.02);
  B.a(CX(0.0042, -0.022, 0.022, 10), black, 0, 0.0, 0.02);
  B.a(RB(0.005, 0.006, 0.016, 0.002), steel, 0.0205, -0.03, -0.0);
  screwL(B, steel, 0.018, 0.09, 1);
  screwL(B, steel, 0.018, 0.09, -1);
  screwL(B, steel, -0.02, -0.1, -1);
  pin(B, black, -0.024, 0.0, 0.0024, 0.04);
  // barrel (tapered), ventilated rib, bead, mag tube, barrel band, mag cap
  B.a(
    L(
      [
        [0.0155, -0.1],
        [0.0155, -0.4],
        [0.0143, -0.55],
        [0.0138, -0.8],
        [0.0125, -0.812],
      ],
      18,
    ),
    gun,
    0,
    0.013,
    0,
  );
  B.a(
    E(
      [
        [-0.115, 0.0285],
        [-0.8, 0.0285],
        [-0.8, 0.0215],
        [-0.115, 0.0215],
      ],
      0.0088,
      { r: 0.0008, b: 0.0006 },
    ),
    black,
    0,
    0.0,
    0,
  );
  B.a(SPH(0.0042, 8), brass, 0, 0.0412, -0.795);
  B.a(RB(0.003, 0.014, 0.003, 0.0008), brass, 0, 0.0345, -0.795);
  B.a(
    L(
      [
        [0.0128, -0.1],
        [0.0128, -0.715],
      ],
      14,
    ),
    gun,
    0,
    -0.0215,
    0,
  );
  B.a(
    L(
      [
        [0.0172, -0.708],
        [0.0172, -0.742],
        [0.0145, -0.745],
        [0, -0.745],
      ],
      16,
    ),
    steel,
    0,
    -0.0215,
    0,
  );
  B.a(
    L(
      [
        [0.019, -0.69],
        [0.019, -0.704],
        [0.0152, -0.704],
        [0.0152, -0.69],
      ],
      18,
    ),
    black,
    0,
    0.0,
    0,
    0,
    0,
    0,
    [1, 1, 1],
  );
  B.a(TOR(0.006, 0.0016, 12), steel, 0, -0.044, -0.724, 0, Math.PI / 2, 0);
  // stock + wrist + pistol-style grip, buttplate
  B.a(
    E(
      [
        [0.108, 0.032, 0.02],
        [0.2, 0.029, 0.06],
        [0.33, 0.02, 0.08],
        [0.46, 0.006, 0.014],
        [0.495, 0.004, 0.004],
        [0.502, -0.106, 0.004],
        [0.488, -0.118, 0.014],
        [0.33, -0.078, 0.08],
        [0.2, -0.056, 0.06],
        [0.108, -0.044, 0.02],
      ],
      0.032,
      { r: 0.007, b: 0.002 },
    ),
    walnut,
  );
  B.a(
    E(
      [
        [0.498, 0.006],
        [0.512, 0.004],
        [0.52, -0.112],
        [0.502, -0.12],
      ],
      0.045,
      { r: 0.003, b: 0.0015 },
    ),
    rubber,
  );
  B.a(
    E(
      [
        [0.075, -0.04],
        [0.112, -0.04],
        [0.13, -0.122],
        [0.108, -0.14],
        [0.078, -0.132],
        [0.066, -0.06],
      ],
      0.034,
      { r: 0.007, b: 0.002 },
    ),
    walnut,
  );
  tguard(B, gun, 0.02, -0.062, -0.043, 0.04, 0.006);
  trigger(B, black, 0.004, -0.043, 0.025);
  swivel(B, steel, 0, -0.07, 0.48);
  B.done();
  // pump forend (ribbed) + action bars, in a group so it slides
  P.pump = new THREE.Group();
  g.add(P.pump);
  const PB = GB(P.pump);
  const fp = [[0, -0.282]];
  for (let z = -0.286; z >= -0.44; z -= 0.004) {
    const k = Math.sin(((z + 0.286) * 2 * Math.PI) / 0.02);
    fp.push([0.0295 + (k > 0 ? 0.0016 : 0) * (k > 0.4 ? 1 : k / 0.4), z]);
  }
  fp.push([0.0285, -0.444], [0, -0.444]);
  PB.a(L(fp, 24), walnutC, 0, -0.0215, 0);
  PB.a(
    L(
      [
        [0.019, -0.27],
        [0.019, -0.282],
        [0.0145, -0.282],
        [0.0145, -0.27],
      ],
      18,
    ),
    black,
    0,
    -0.0215,
    0,
  );
  for (const sx of [-1, 1]) PB.a(CY(0.0036, -0.12, -0.285, 8), steel, sx * 0.0185, -0.0215, 0);
  PB.done();
  leftHand(P.pump, 0, -0.05, -0.36, 0, { yb: -0.003, hw: 0.029 });
  rightHand(g, 0, -0.12, 0.115, -0.32, { zf: -0.036, zb: 0.015, yb: -0.012 });
  P.shell = new THREE.Group();
  g.add(P.shell);
  const SB = GB(P.shell);
  SB.a(CY(0.0095, -0.025, 0.025, 12), NM.shotgun.shellRed);
  SB.a(CY(0.0098, 0.025, 0.036, 12), brass);
  SB.done();
  P.shell.visible = false;
  const mz = new THREE.Object3D();
  mz.position.set(0, 0.013, -0.82);
  g.add(mz);
  const ej = new THREE.Object3D();
  ej.position.set(0.025, 0.01, 0.0);
  g.add(ej);
  return { g, P, muzzle: mz, eject: ej, sightY: 0.056, rearZ: -0.02, flash: 1.5 };
}
function buildPistol() {
  const g = new THREE.Group(),
    P = {},
    B = GB(g),
    { steel, gun, park, black, poly, rubber } = NM.pistol;
  // slide group: slide with serrations, ejection port, sights, hammer, barrel
  P.slide = new THREE.Group();
  g.add(P.slide);
  const S = GB(P.slide);
  S.a(
    E(
      [
        [0.067, 0.0465],
        [0.067, 0.0135],
        [-0.134, 0.0135],
        [-0.134, 0.039],
        [-0.126, 0.0465],
      ],
      0.03,
      { r: 0.0035, b: 0.0018 },
    ),
    black,
  );
  S.a(
    E(
      [
        [0.06, 0.0485],
        [-0.115, 0.0485],
        [-0.115, 0.0455],
        [0.06, 0.0455],
      ],
      0.0105,
      { r: 0.0005, b: 0.0004 },
    ),
    steel,
  );
  for (let i = 0; i < 7; i++) {
    S.a(RB(0.0316, 0.028, 0.0022, 0.0007), rubber, 0, 0.0305, 0.0215 + i * 0.0072);
  }
  for (let i = 0; i < 4; i++) {
    S.a(RB(0.0316, 0.02, 0.0018, 0.0006), rubber, 0, 0.0325, -0.108 + i * 0.0062);
  }
  S.a(RB(0.0034, 0.014, 0.052, 0.003), steel, 0.0152, 0.036, -0.03);
  S.a(RB(0.0034, 0.014, 0.052, 0.003), rubber, -0.0152, 0.036, -0.03, 0, 0, 0, 0.001);
  S.a(
    E(
      [
        [0.056, 0.0545],
        [0.062, 0.0545],
        [0.064, 0.0485],
        [0.052, 0.0485],
      ],
      0.014,
      { r: 0.0008, b: 0.0005 },
    ),
    black,
  );
  S.a(
    E(
      [
        [0.056, 0.0485],
        [0.0465, 0.0485],
        [0.0465, 0.0545],
        [0.0485, 0.0545],
        [0.0485, 0.0525],
        [0.0535, 0.0525],
        [0.0535, 0.0545],
        [0.056, 0.0545],
      ],
      0.014,
      { r: 0.0003, b: 0 },
    ),
    black,
  );
  S.a(
    E(
      [
        [-0.12, 0.0585],
        [-0.124, 0.0585],
        [-0.128, 0.0485],
        [-0.116, 0.0485],
      ],
      0.005,
      { r: 0.0005, b: 0.0004 },
    ),
    steel,
  );
  S.a(
    E(
      [
        [0.072, 0.0415],
        [0.082, 0.036],
        [0.083, 0.0315],
        [0.07, 0.033],
      ],
      0.006,
      { r: 0.001, b: 0.0007 },
    ),
    steel,
  );
  S.a(
    L(
      [
        [0.0058, -0.134],
        [0.0058, -0.153],
      ],
      12,
    ),
    steel,
    0,
    0.0275,
    0,
  );
  S.a(
    L(
      [
        [0.0105, -0.13],
        [0.0105, -0.14],
        [0.0062, -0.14],
        [0.0062, -0.13],
      ],
      14,
    ),
    steel,
    0,
    0.0275,
    0,
  );
  S.done();
  // frame, grip (stippled via bump), trigger guard, trigger, mag baseplate, controls
  B.a(
    E(
      [
        [0.0625, 0.0135],
        [0.0625, -0.004],
        [-0.01, -0.0045],
        [-0.113, -0.0045],
        [-0.113, 0.0135],
      ],
      0.029,
      { r: 0.0025 },
    ),
    poly,
  );
  B.a(
    E(
      [
        [0.07, 0.012],
        [0.012, 0.0125],
        [0.0125, -0.014],
        [0.03, -0.118],
        [0.092, -0.118],
        [0.077, -0.02],
        [0.082, 0.0],
        [0.0745, 0.014],
      ],
      0.031,
      { r: 0.006, b: 0.002 },
    ),
    poly,
  );
  B.a(
    E(
      [
        [0.03, -0.118],
        [0.094, -0.118],
        [0.095, -0.127],
        [0.03, -0.127],
      ],
      0.0305,
      { r: 0.0025 },
    ),
    black,
  );
  B.a(RB(0.0034, 0.02, 0.01, 0.002), steel, 0.0165, -0.012, 0.0165);
  B.a(CY(0.004, 0, 0.002, 10), steel, 0.0165, -0.024, 0.0285, 0, Math.PI / 2, 0);
  B.a(
    E(
      [
        [0.003, 0.01],
        [0.032, 0.006],
        [0.036, 0.003],
        [0.0, 0.0],
      ],
      0.0032,
      { r: 0.0008, b: 0.0005 },
    ),
    steel,
    -0.0155,
    0.0,
    0.0,
  );
  tguard(B, poly, 0.0155, -0.036, -0.0045, 0.034, 0.0066);
  trigger(B, steel, 0.0, -0.0045, 0.022);
  B.a(RB(0.0036, 0.006, 0.026, 0.002), black, 0.0156, 0.008, 0.04);
  B.a(RB(0.032, 0.007, 0.014, 0.002), black, 0, -0.0005, -0.112);
  B.a(SPH(0.0022, 7), steel, 0.0156, 0.004, -0.04);
  B.a(SPH(0.0022, 7), steel, -0.0156, 0.004, -0.04);
  B.a(TOR(0.0045, 0.0013, 12), steel, 0, -0.121, 0.09, Math.PI / 2, 0, 0);
  B.done();
  rightHand(g, 0, -0.045, 0.068, -0.2, { zf: -0.05, zb: 0.012, yb: -0.058 });
  rightHand(g, 0, -0.045, 0.068, -0.2, {
    zf: -0.05,
    zb: 0.012,
    yb: -0.058,
    mir: true,
    side: 'L',
    nf: 3,
    lift: -0.012,
    El: [-0.15, -0.3, 0.55],
  });
  const mz = new THREE.Object3D();
  mz.position.set(0, 0.0275, -0.154);
  g.add(mz);
  const ej = new THREE.Object3D();
  ej.position.set(0.018, 0.035, -0.02);
  g.add(ej);
  P.mag = null;
  return { g, P, muzzle: mz, eject: ej, sightY: 0.0545, rearZ: 0.052, flash: 0.55 };
}
function buildSniper() {
  const g = new THREE.Group(),
    P = {},
    B = GB(g),
    { steel, gun, park, black, poly, rubber, walnut, lens } = NM.sniper;
  // round receiver w/ ejection port, tapered barrel, muzzle brake
  B.a(
    L(
      [
        [0.0192, 0.1],
        [0.0192, -0.07],
        [0.0165, -0.075],
        [0.0165, -0.2],
      ],
      22,
    ),
    park,
    0,
    0.004,
    0,
  );
  B.a(RB(0.004, 0.016, 0.05, 0.004), black, 0.0185, 0.008, -0.015);
  B.a(CY(0.0192, 0.1, 0.122, 20), park, 0, 0.004, 0);
  B.a(
    E(
      [
        [0.052, 0.018],
        [0.01, 0.018],
        [0.01, 0.0],
        [0.052, -0.006],
      ],
      0.0215,
      { r: 0.003 },
    ),
    park,
    0,
    0.0,
    0,
  );
  B.a(
    L(
      [
        [0.0132, -0.19],
        [0.0132, -0.3],
        [0.0112, -0.55],
        [0.0098, -0.8],
        [0.0108, -0.806],
        [0.0108, -0.83],
        [0, -0.83],
      ],
      18,
    ),
    gun,
    0,
    0.004,
    0,
  );
  B.a(
    L(
      [
        [0.0125, -0.82],
        [0.0158, -0.826],
        [0.0158, -0.876],
        [0.0128, -0.885],
        [0, -0.885],
      ],
      18,
    ),
    black,
    0,
    0.004,
    0,
  );
  for (let k = 0; k < 3; k++)
    (B.a(
      RB(0.0022, 0.008, 0.016, 0.001),
      rubber,
      0,
      0.004,
      -0.84 - k * 0.014,
      0,
      0,
      0,
      [1, 1, 1],
      0,
    ),
      B.a(RB(0.034, 0.002, 0.008, 0.0008), rubber, 0, 0.004, -0.84 - k * 0.014));
  B.a(CY(0.0185, -0.172, -0.188, 18), steel, 0, 0.004, 0);
  // wood stock: forend, action bed, comb with cheek rise, butt; grip; magazine; guard
  B.a(
    E(
      [
        [-0.5, -0.004],
        [-0.5, -0.05],
        [-0.38, -0.056],
        [-0.15, -0.058],
        [-0.03, -0.062],
        [0.07, -0.064],
        [0.115, -0.056],
        [0.12, -0.012],
        [0.115, 0.0],
        [0.06, -0.003],
        [-0.03, -0.002],
        [-0.28, -0.003],
        [-0.4, -0.002],
        [-0.46, -0.004],
      ],
      0.05,
      { r: 0.01 },
    ),
    walnut,
  );
  B.a(
    E(
      [
        [0.1, 0.006, 0.02],
        [0.2, 0.014, 0.06],
        [0.29, 0.034, 0.05],
        [0.36, 0.032, 0.035],
        [0.4, 0.016, 0.012],
        [0.412, 0.012, 0.004],
        [0.418, -0.114, 0.004],
        [0.4, -0.12, 0.014],
        [0.3, -0.092, 0.08],
        [0.22, -0.062, 0.06],
        [0.11, -0.056, 0.02],
      ],
      0.046,
      { r: 0.014, b: 0.0022 },
    ),
    walnut,
  );
  B.a(
    E(
      [
        [0.406, 0.014],
        [0.42, 0.01],
        [0.426, -0.118],
        [0.41, -0.124],
      ],
      0.047,
      { r: 0.003, b: 0.0015 },
    ),
    rubber,
  );
  B.a(
    E(
      [
        [0.07, -0.052],
        [0.115, -0.052],
        [0.134, -0.128],
        [0.11, -0.148],
        [0.078, -0.14],
        [0.062, -0.07],
      ],
      0.036,
      { r: 0.008, b: 0.002 },
    ),
    walnut,
  );
  B.a(
    E(
      [
        [0.056, -0.062],
        [-0.01, -0.062],
        [-0.012, -0.08],
        [0.052, -0.082],
      ],
      0.034,
      { r: 0.004 },
    ),
    black,
  );
  tguard(B, gun, 0.026, -0.05, -0.062, 0.036, 0.006);
  trigger(B, black, 0.004, -0.062, 0.024);
  swivel(B, steel, 0, -0.062, 0.38);
  B.a(CX(0.0035, -0.01, 0.01, 8), steel, 0, -0.056, -0.34);
  B.a(SPH(0.0042, 8), steel, 0.0, -0.062, -0.46);
  pin(B, steel, -0.012, 0.085, 0.0024, 0.04);
  pin(B, steel, -0.012, -0.02, 0.0024, 0.04);
  // scope: tube, bell ends, turrets, rings
  B.a(
    L(
      [
        [0.0172, 0.15],
        [0.0172, -0.14],
      ],
      24,
    ),
    black,
    0,
    0.092,
    0,
  );
  B.a(
    L(
      [
        [0.0172, -0.14],
        [0.021, -0.17],
        [0.0265, -0.215],
        [0.0275, -0.235],
        [0.0255, -0.236],
        [0.0245, -0.232],
      ],
      24,
    ),
    black,
    0,
    0.092,
    0,
  );
  B.a(
    L(
      [
        [0.0172, 0.14],
        [0.0195, 0.165],
        [0.0225, 0.185],
        [0.0235, 0.195],
        [0.0215, 0.196],
      ],
      24,
    ),
    black,
    0,
    0.092,
    0,
  );
  B.a(
    L(
      [
        [0.022, 0.005],
        [0.022, -0.03],
        [0.0172, -0.03],
        [0.0172, 0.005],
      ],
      24,
    ),
    black,
    0,
    0.092,
    0,
  );
  B.a(
    L(
      [
        [0.0142, -0.0485],
        [0.0142, -0.062],
        [0.0172, -0.062],
        [0.0172, -0.0485],
      ],
      22,
    ),
    steel,
    0,
    0.092,
    0,
  );
  B.a(CY(0.0077, 0, 0.016, 18), black, 0, 0.106, -0.015, -Math.PI / 2, 0, 0);
  B.a(CY(0.0088, 0, 0.005, 18), steel, 0, 0.121, -0.015, -Math.PI / 2, 0, 0);
  B.a(CY(0.0075, 0, 0.014, 18), black, 0.018, 0.092, -0.015, 0, Math.PI / 2, 0);
  B.a(CY(0.0085, 0, 0.004, 18), steel, 0.032, 0.092, -0.015, 0, Math.PI / 2, 0);
  for (const z of [-0.105, 0.06]) {
    B.a(
      EH(
        [
          [0.014, 0.06],
          [0.014, 0.115],
          [-0.014, 0.115],
          [-0.014, 0.06],
        ],
        [
          [0.0095, 0.068],
          [0.0095, 0.1],
          [-0.0095, 0.1],
          [-0.0095, 0.068],
        ],
        0.034,
        { r: 0.004, hr: 0.002 },
      ),
      black,
      0,
      0,
      z,
      0,
      0,
      0,
      1,
    );
    B.a(RB(0.028, 0.008, 0.028, 0.003), black, 0, 0.062, z);
  }
  B.a(RB(0.02, 0.01, 0.1, 0.003), black, 0, 0.0585, -0.02);
  B.a(CY(0.0016, 0, 0.018, 6), steel, 0.0, 0.096, 0.18, 0, 0, 0);
  B.done();
  const l1 = meshAt(g, new THREE.CircleGeometry(0.0245, 24), lens, 0, 0.092, -0.2365);
  l1.rotation.y = Math.PI;
  const l2 = meshAt(g, new THREE.CircleGeometry(0.0165, 20), lens, 0, 0.092, 0.1965);
  // bolt (group): bolt body + shroud, with swept handle and round knob (separate group so it rotates)
  P.bolt = new THREE.Group();
  P.bolt.position.set(0, 0.018, 0.08);
  g.add(P.bolt);
  const BB = GB(P.bolt);
  BB.a(
    L(
      [
        [0.0086, -0.05],
        [0.0086, 0.04],
        [0.0105, 0.042],
        [0.0105, 0.075],
        [0.0075, 0.088],
        [0, 0.088],
      ],
      16,
    ),
    steel,
  );
  BB.done();
  P.handle = new THREE.Group();
  P.handle.position.set(0.0, 0, 0.03);
  P.bolt.add(P.handle);
  const HB = GB(P.handle);
  HB.a(CX(0.0044, 0.008, 0.052, 10), steel, 0, -0.002, 0, 0, 0, -0.28);
  HB.a(SPH(0.0125, 14), steel, 0.06, -0.016, 0);
  HB.a(CX(0.0065, 0.0, 0.012, 12), steel, 0, 0, 0);
  HB.done();
  P.shell = new THREE.Group();
  g.add(P.shell);
  const SB = GB(P.shell);
  SB.a(CY(0.0058, -0.03, 0.03, 10), NM.sniper.brass);
  SB.a(
    L(
      [
        [0.0058, -0.03],
        [0.0045, -0.05],
        [0.0, -0.055],
      ],
      10,
    ),
    steel,
  );
  SB.done();
  P.shell.visible = false;
  const mz = new THREE.Object3D();
  mz.position.set(0, 0.004, -0.89);
  g.add(mz);
  const ej = new THREE.Object3D();
  ej.position.set(0.025, 0.02, 0.05);
  g.add(ej);
  rightHand(g, 0, -0.135, 0.105, -0.35, { zf: -0.023, zb: 0.032, yb: -0.012 });
  leftHand(g, 0, -0.1, -0.3, 0, { yb: 0.043, hw: 0.025 });
  return { g, P, muzzle: mz, eject: ej, sightY: 0.092, rearZ: 0.17, flash: 1.3 };
}
function buildGL() {
  const g = new THREE.Group(),
    P = {},
    B = GB(g),
    { steel, gun, park, black, poly, rubber, walnut, walnutC, brass } = NM.gl;
  // receiver w/ hinge, latch lever, folding leaf sight, wood stock, grip, guard
  B.a(
    E(
      [
        [0.118, 0.034],
        [-0.028, 0.034],
        [-0.034, 0.028],
        [-0.034, -0.026],
        [-0.0, -0.034],
        [0.118, -0.03],
      ],
      0.042,
      { r: 0.006 },
    ),
    gun,
    0,
    0.006,
    0,
  );
  B.a(CX(0.0075, -0.026, 0.026, 14), steel, 0, 0.012, -0.026);
  B.a(CX(0.0045, -0.03, 0.03, 10), black, 0, 0.012, -0.026);
  B.a(
    E(
      [
        [0.06, 0.006],
        [-0.02, 0.006],
        [-0.026, 0.0],
        [-0.02, -0.006],
        [0.06, -0.006],
      ],
      0.006,
      { r: 0.002, b: 0.001 },
    ),
    steel,
    0.0235,
    0.042,
    0,
    0,
    0,
    0,
  );
  B.a(
    E(
      [
        [0.11, 0.006],
        [0.05, 0.006],
        [0.04, 0],
        [0.05, -0.007],
        [0.11, -0.007],
      ],
      0.008,
      { r: 0.002, b: 0.001 },
    ),
    steel,
    0,
    0.0405,
    0,
  );
  B.a(
    E(
      [
        [0.04, 0.036],
        [0.026, 0.036],
        [0.026, 0.0805],
        [0.03, 0.0765],
        [0.036, 0.0765],
        [0.04, 0.0805],
      ],
      0.0075,
      { r: 0.0008, b: 0.0005 },
    ),
    steel,
    0,
    0.0,
    0,
  );
  B.a(
    E(
      [
        [0.05, 0.04],
        [0.016, 0.04],
        [0.016, 0.044],
        [0.05, 0.044],
      ],
      0.02,
      { r: 0.002 },
    ),
    black,
  );
  for (const sx of [-1, 1]) B.a(SPH(0.003, 8), steel, sx * 0.0225, 0.012, -0.026);
  B.a(
    E(
      [
        [0.108, 0.028],
        [0.22, 0.026],
        [0.32, 0.02],
        [0.4, 0.006],
        [0.41, 0.0],
        [0.416, -0.102],
        [0.4, -0.114],
        [0.3, -0.082],
        [0.2, -0.056],
        [0.108, -0.04],
      ],
      0.042,
      { r: 0.007, b: 0.002 },
    ),
    walnut,
  );
  B.a(
    E(
      [
        [0.404, 0.01],
        [0.418, 0.006],
        [0.426, -0.108],
        [0.41, -0.118],
      ],
      0.045,
      { r: 0.003, b: 0.0015 },
    ),
    rubber,
  );
  B.a(
    E(
      [
        [0.07, -0.04],
        [0.108, -0.04],
        [0.126, -0.112],
        [0.104, -0.13],
        [0.075, -0.12],
        [0.062, -0.06],
      ],
      0.034,
      { r: 0.007, b: 0.002 },
    ),
    walnut,
  );
  tguard(B, gun, 0.026, -0.034, -0.034, 0.036, 0.006);
  trigger(B, black, 0.004, -0.034, 0.024);
  swivel(B, steel, 0, -0.04, 0.39);
  B.done();
  // barrel group (hinged): fat lathed tube, muzzle, forend, front sight
  P.barrel = new THREE.Group();
  P.barrel.position.set(0, 0.016, -0.01);
  g.add(P.barrel);
  const BB = GB(P.barrel);
  BB.a(
    L(
      [
        [0.0235, 0.016],
        [0.0235, -0.03],
        [0.0215, -0.05],
        [0.0215, -0.36],
        [0.0238, -0.378],
        [0.0238, -0.4],
        [0.0205, -0.402],
        [0.0185, -0.4],
      ],
      28,
    ),
    gun,
  );
  BB.a(
    L(
      [
        [0.0245, -0.395],
        [0.0245, -0.41],
        [0.0215, -0.41],
        [0.0215, -0.395],
      ],
      24,
    ),
    black,
  );
  BB.a(
    L(
      [
        [0.0245, -0.02],
        [0.0245, -0.03],
        [0.0225, -0.03],
        [0.0225, -0.02],
      ],
      24,
    ),
    steel,
  );
  BB.a(
    X(
      [
        [-0.026, -0.004],
        [-0.0305, 0.012],
        [-0.026, 0.028],
        [0.026, 0.028],
        [0.0305, 0.012],
        [0.026, -0.004],
      ],
      0.15,
      { r: 0.008, b: 0.0015 },
    ),
    walnutC,
    0,
    -0.044,
    -0.11,
  );
  BB.a(
    E(
      [
        [-0.04, -0.014],
        [-0.17, -0.014],
        [-0.17, -0.02],
        [-0.04, -0.02],
      ],
      0.034,
      { r: 0.002 },
    ),
    steel,
    0,
    -0.018,
    0,
  );
  BB.a(
    E(
      [
        [-0.39, 0.034],
        [-0.396, 0.034],
        [-0.4, 0.0235],
        [-0.388, 0.0235],
      ],
      0.004,
      { r: 0.0006, b: 0.0004 },
    ),
    steel,
    0,
    0,
    0,
  );
  BB.a(
    E(
      [
        [-0.36, 0.0215],
        [-0.365, 0.0215],
        [-0.368, 0.0325],
        [-0.361, 0.0325],
      ],
      0.01,
      { r: 0.0006, b: 0.0004 },
    ),
    black,
  );
  BB.done();
  P.shell = new THREE.Group();
  g.add(P.shell);
  const SB = GB(P.shell);
  SB.a(CY(0.0195, -0.027, 0.027, 16), brass);
  SB.a(CY(0.0205, 0.027, 0.036, 16), steel);
  SB.a(
    L(
      [
        [0.0155, -0.027],
        [0.0075, -0.062],
        [0, -0.066],
      ],
      14,
    ),
    black,
  );
  SB.done();
  P.shell.visible = false;
  rightHand(g, 0, -0.115, 0.105, -0.32, { zf: -0.026, zb: 0.022, yb: -0.012 });
  leftHand(g, 0, -0.095, -0.12, 0, { yb: 0.063, hw: 0.029 });
  const mz = new THREE.Object3D();
  mz.position.set(0, 0.016, -0.43);
  P.barrel.add(mz);
  mz.position.set(0, 0, -0.42);
  const ej = new THREE.Object3D();
  ej.position.set(0, 0.03, 0.05);
  g.add(ej);
  return { g, P, muzzle: mz, eject: ej, sightY: 0.08, rearZ: 0.03, flash: 1.0 };
}
// glowing strips, rings and sight dots per blaster
function addNeon(id, b) {
  const g = NM[id].glow,
    g2 = NM[id].glow2,
    P = b.P;
  const gs = (B, m, x, y, z0, z1, h = 0.0035, w = 0.0016) =>
    B.a(RB(w, h, Math.abs(z1 - z0), Math.min(w, h) * 0.45), m, x, y, (z0 + z1) / 2);
  const gr = (B, m, r, y, z, t = 0.0018) => B.a(TOR(r, t, 28), m, 0, y, z);
  const dot = (B, m, x, y, z, r = 0.0022) => B.a(SPH(r, 8), m, x, y, z);
  const B = GB(b.g),
    S2 = [-1, 1];
  if (id === 'rifle') {
    for (const sx of S2) {
      gs(B, g, sx * 0.0182, 0.02, 0.09, -0.2);
      gs(B, g, sx * 0.0212, -0.012, 0.17, 0.31, 0.004);
    }
    gs(B, g2, 0, 0.0735, 0.07, -0.07, 0.0016, 0.006);
    for (const z of [-0.25, -0.31, -0.37, -0.43]) gr(B, g, 0.0328, 0, z);
    gr(B, g2, 0.0158, 0, -0.808, 0.0015);
    dot(B, g2, 0, 0.0855, -0.4915);
    gr(B, g2, 0.0075, 0.082, 0.057, 0.0012);
  }
  if (id === 'ak') {
    for (const sx of S2) {
      gs(B, g, sx * 0.0208, -0.012, 0.1, -0.25);
      gs(B, g, sx * 0.0281, -0.004, -0.275, -0.45, 0.003);
      gs(B, g, sx * 0.0185, -0.022, 0.19, 0.4, 0.004);
    }
    gr(B, g2, 0.0152, -0.002, -0.668);
    gr(B, g2, 0.0158, 0, -0.59);
    dot(B, g2, 0, 0.069, -0.622);
    dot(B, g2, 0, 0.067, -0.203, 0.0018);
  }
  if (id === 'shotgun') {
    gs(B, g, 0, 0.0292, -0.12, -0.79, 0.0016, 0.004);
    for (const sx of S2) {
      gs(B, g, sx * 0.0195, 0.002, 0.1, -0.1, 0.004);
      gs(B, g2, sx * 0.0165, -0.025, 0.2, 0.44, 0.004);
    }
    gr(B, g2, 0.0175, 0.013, -0.79);
    const PB = GB(P.pump);
    for (const z of [-0.29, -0.36, -0.43]) gr(PB, g, 0.0318, -0.0215, z);
    PB.done();
  }
  if (id === 'pistol') {
    const S = GB(P.slide);
    for (const sx of S2) {
      gs(S, g, sx * 0.0155, 0.026, 0.05, -0.125, 0.003);
      dot(S, g2, sx * 0.0035, 0.056, -0.121, 0.0016);
      dot(S, g2, sx * 0.005, 0.0535, 0.058, 0.0016);
    }
    S.done();
    for (const sx of S2) gs(B, g2, sx * 0.0151, 0.005, 0.055, -0.105, 0.0025);
  }
  if (id === 'sniper') {
    gr(B, g, 0.0135, 0.004, -0.3);
    gr(B, g, 0.0122, 0.004, -0.45);
    gr(B, g, 0.011, 0.004, -0.6);
    gr(B, g2, 0.0162, 0.004, -0.86);
    gr(B, g, 0.0278, 0.092, -0.234);
    gr(B, g, 0.0238, 0.092, 0.194);
    gr(B, g2, 0.0176, 0.092, -0.1);
    for (const sx of S2) {
      gs(B, g, sx * 0.0232, -0.03, 0.12, 0.36, 0.004);
      gs(B, g2, sx * 0.0252, -0.03, -0.46, -0.05, 0.003);
    }
  }
  if (id === 'gl') {
    const BB = GB(P.barrel);
    for (const z of [-0.1, -0.2, -0.3]) gr(BB, g, 0.0222, 0, z);
    gr(BB, g2, 0.0246, 0, -0.4);
    BB.done();
    for (const sx of S2) {
      gs(B, g2, sx * 0.0212, 0.01, 0.1, -0.02, 0.004);
      gs(B, g, sx * 0.0212, -0.03, 0.15, 0.38, 0.004);
    }
  }
  B.done();
}
function addEmitter(id, b) {
  const em = new THREE.Mesh(
    new THREE.SphereGeometry(id === 'gl' ? 0.02 : id === 'sniper' ? 0.011 : 0.008, 12, 8),
    NM[id].glow2,
  );
  b.muzzle.add(em);
  const rg = new THREE.Mesh(
    new THREE.TorusGeometry(id === 'gl' ? 0.03 : 0.014, 0.0016, 8, 24),
    NM[id].glow,
  );
  b.muzzle.add(rg);
}
function attachBlenderGlove(parent, side, x, y, z, rx = 0, ry = 0, rz = 0, sc = 1) {
  const h = new THREE.Group();
  h.position.set(x, y, z);
  h.rotation.set(rx, ry, rz);
  if (sc !== 1) h.scale.setScalar(sc);
  h.userData.glove = true;
  h.userData.side = side === 'right' ? 'R' : 'L';
  GLOVES.push(h);
  // Group the Blender glove pieces into anatomical parts: palm, sleeve, knuckle guard,
  // velcro wrist strap, and one mesh per finger / thumb (finger body + leather tip + guard pad).
  // Each finger keeps its own materials through geometry groups, so every detail stays visible.
  const groups = new Map();
  for (const part of BLENDER_DATA.hands[side]) {
    const key = part.grp || part.m;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(part);
  }
  for (const parts of groups.values()) {
    if (parts.length === 1) {
      h.add(new THREE.Mesh(decodeBlenderGeo(parts[0], gloveUVKey(h.userData.side, parts[0])), getBlenderMat(parts[0].m)));
      continue;
    }
    const geos = parts.map((part) => decodeBlenderGeo(part, gloveUVKey(h.userData.side, part)));
    let nv = 0,
      ni = 0;
    for (const geo of geos) {
      nv += geo.attributes.position.count;
      ni += geo.index.count;
    }
    const pos = new Float32Array(nv * 3),
      nrm = new Float32Array(nv * 3);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    const merged = new THREE.BufferGeometry();
    const mats = [];
    let vo = 0,
      io = 0;
    geos.forEach((geo, k) => {
      pos.set(geo.attributes.position.array, vo * 3);
      nrm.set(geo.attributes.normal.array, vo * 3);
      const src = geo.index.array;
      for (let i = 0; i < src.length; i++) idx[io + i] = src[i] + vo;
      merged.addGroup(io, src.length, k);
      mats.push(getBlenderMat(parts[k].m));
      vo += geo.attributes.position.count;
      io += src.length;
    });
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    merged.setIndex(new THREE.BufferAttribute(idx, 1));
    merged.computeBoundingSphere();
    h.add(new THREE.Mesh(merged, mats));
  }
  parent.add(h);
  return h;
}
// Remove triangles whose three vertices all satisfy pred (used to take the old opaque box optic off the charcoal circuit rifle).
function stripBlenderTris(mesh, pred) {
  const geo = mesh.geometry,
    pos = geo.attributes.position,
    idx = geo.index.array,
    keep = [];
  const v = (i) => [pos.getX(i), pos.getY(i), pos.getZ(i)];
  for (let t = 0; t < idx.length; t += 3) {
    if (pred(v(idx[t])) && pred(v(idx[t + 1])) && pred(v(idx[t + 2]))) continue;
    keep.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  geo.setIndex(keep);
}
const REFLEX_DOTS = [];
// Sleek, compact, wide low-profile chamfered open-frame digital micro-reflex sight with a 100% crystal-clear window.
function addDigitalReflexSight(g) {
  const black = getBlenderMat('matte_black');
  const dark = getBlenderMat('dark_metal');
  const steel = getBlenderMat('gunmetal');
  const trim = getBlenderMat('glow_cyan');
  const sight = new THREE.Group();
  sight.name = 'digitalReflexSight';
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    sight.add(m);
    return m;
  };
  const zc = -0.088; // optic centre along the top rail
  // Compact low-profile rectangular Picatinny rail mount base + riser deck
  add(new THREE.BoxGeometry(0.044, 0.011, 0.068), dark, 0, 0.0625, zc);
  add(new THREE.BoxGeometry(0.048, 0.0055, 0.056), black, 0, 0.0695, zc);
  // Side cross-bolt clamp lugs & hex tension bolts
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.0045, 0.0085, 0.022), steel, sx * 0.0235, 0.0625, zc + 0.004);
    const bolt = add(
      new THREE.CylinderGeometry(0.0032, 0.0032, 0.005, 6),
      steel,
      sx * 0.0255,
      0.0625,
      zc + 0.004,
    );
    bolt.rotation.z = Math.PI / 2;
  }
  // Windage & elevation micro-turret screws
  const windage = add(
    new THREE.CylinderGeometry(0.0028, 0.0028, 0.003, 12),
    steel,
    0.0245,
    0.0695,
    zc + 0.016,
  );
  windage.rotation.z = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.0032, 0.0032, 0.003, 12), steel, 0.012, 0.073, zc + 0.022);
  // Compact rear LED emitter housing tucked below the window sill
  add(new THREE.BoxGeometry(0.024, 0.0055, 0.014), black, 0, 0.0725, zc + 0.024);
  // Wide, low-profile angular/chamfered open-frame protective shroud (single sleek hood, NOT a deep round tunnel)
  const hwBot = 0.0275,
    hwTop = 0.0245,
    iwBot = 0.023,
    iwTop = 0.0205;
  const yb = 0.0725,
    yCham = 0.0995,
    topOut = 0.1075,
    topIn = 0.1025;
  const sh = new THREE.Shape();
  sh.moveTo(-hwBot, yb);
  sh.lineTo(-hwTop, yCham);
  sh.lineTo(-hwTop + 0.0075, topOut);
  sh.lineTo(hwTop - 0.0075, topOut);
  sh.lineTo(hwTop, yCham);
  sh.lineTo(hwBot, yb);
  sh.lineTo(iwBot, yb);
  sh.lineTo(iwTop, yCham - 0.0015);
  sh.lineTo(iwTop - 0.0055, topIn);
  sh.lineTo(-iwTop + 0.0055, topIn);
  sh.lineTo(-iwTop, yCham - 0.0015);
  sh.lineTo(-iwBot, yb);
  sh.closePath();
  const hoodGeo = new THREE.ExtrudeGeometry(sh, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.0016,
    bevelSize: 0.0012,
    bevelSegments: 2,
  });
  hoodGeo.translate(0, 0, -0.011);
  add(hoodGeo, black, 0, 0, zc - 0.002);
  // Sleek subtle neon-cyan digital trim accents on outer frame sides and base
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.0012, 0.0016, 0.056), trim, sx * 0.0246, 0.0695, zc);
    add(
      new THREE.BoxGeometry(0.0012, 0.015, 0.0016),
      trim,
      sx * (hwBot - 0.0005),
      yb + 0.011,
      zc + 0.0102,
    );
  }
  add(new THREE.BoxGeometry(0.018, 0.0014, 0.0014), trim, 0, topOut + 0.0008, zc + 0.0095);
  // 100% crystal-clear open viewing window (NO tinted/hazy glass pane)
  // Crisp glowing cyan-blue aiming dot, lit only in ADS, centred cleanly in the open window
  const dotY = 0.089;
  const halo = new THREE.Mesh(
    new THREE.CircleGeometry(0.0022, 20),
    new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  const dot = new THREE.Mesh(
    new THREE.CircleGeometry(0.00095, 20),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x00f0ff).multiplyScalar(2.4),
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    }),
  );
  for (const d of [halo, dot]) {
    d.position.set(0, dotY, zc + 0.008);
    d.visible = false;
    d.renderOrder = 999;
    sight.add(d);
    REFLEX_DOTS.push(d);
  }
  dot.position.z += 0.0002;
  g.add(sight);
  return sight;
}
// Clearly visible 3-dot iron sights for the Ion Sidearm: notched rear block with two cyan-blue dots, front post with one.
// Smoothed: chamfered (bevelled) posts and high-segment round dots so nothing reads as blocky up close.
function sidearmBevelBox(sx, sy, sz, bev) {
  const b = Math.min(bev, sx * 0.3, sy * 0.3),
    hw = sx / 2,
    hh = sy / 2;
  const sh = new THREE.Shape();
  sh.moveTo(-hw + b, -hh);
  sh.lineTo(hw - b, -hh);
  sh.lineTo(hw, -hh + b);
  sh.lineTo(hw, hh - b);
  sh.lineTo(hw - b, hh);
  sh.lineTo(-hw + b, hh);
  sh.lineTo(-hw, hh - b);
  sh.lineTo(-hw, -hh + b);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: Math.max(0.0005, sz - 2 * b),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 3,
    curveSegments: 4,
  });
  geo.translate(0, 0, -(sz - 2 * b) / 2);
  return geo;
}
function addSidearmDotSights(slide) {
  const black = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.6, metalness: 0.3 });
  const dotMat = new THREE.MeshStandardMaterial({
    color: 0x22e8ff,
    emissive: 0x3ff0ff,
    emissiveIntensity: 2.4,
    roughness: 0.25,
    metalness: 0.1,
    toneMapped: false,
  });
  dotMat.userData.glow = true;
  const top = 0.048;
  const dotY = 0.0635;
  const mk = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    slide.add(m);
    return m;
  };
  // rear sight: two ears with a vertical U-notch between them
  const rz = 0.066;
  for (const sx of [-1, 1]) {
    mk(sidearmBevelBox(0.0085, 0.026, 0.007, 0.0014), black, sx * 0.0078, top + 0.007, rz);
    mk(new THREE.SphereGeometry(0.0021, 24, 16), dotMat, sx * 0.0078, dotY, rz + 0.0036);
  }
  mk(sidearmBevelBox(0.024, 0.011, 0.007, 0.0012), black, 0, top + 0.0005, rz);
  // front sight post: top stays put (dot height unchanged), bottom extended down to 0.039 so it seats
  // solidly into the slide top (slide top is about 0.045 here) with no gap from any angle
  const fz = -0.14;
  mk(sidearmBevelBox(0.0042, 0.03, 0.005, 0.001), black, 0, 0.0535, fz);
  // small machined base pad around the foot of the post, sunk into the slide top
  mk(sidearmBevelBox(0.0084, 0.007, 0.009, 0.001), black, 0, 0.0432, fz);
  mk(new THREE.SphereGeometry(0.0021, 24, 16), dotMat, 0, dotY, fz + 0.0026);
}
// Arc Cannon (slot #2): classic open rifle iron sights, in neon. Low-profile machined rear leaf with a central open
// U-notch and glowing neon bars on both shoulders; slim front post with a glowing neon tip. Open top, no hood or ring.
function addArcNeonIronSights(g) {
  const dark = getBlenderMat('dark_metal');
  const black = getBlenderMat('matte_black');
  const neon = new THREE.MeshStandardMaterial({
    color: 0x22e8ff,
    emissive: 0x3ff0ff,
    emissiveIntensity: 2.6,
    roughness: 0.25,
    metalness: 0.1,
    toneMapped: false,
  });
  neon.userData.glow = true;
  const mk = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const sightY = 0.092; // shoulder top = front tip top = sight line
  // rear leaf near the back of the upper receiver
  const rz = 0.07;
  mk(sidearmBevelBox(0.04, 0.012, 0.014, 0.0012), dark, 0, 0.0755, rz); // base plate sunk into the top spine (spine top about 0.073)
  for (const sx of [-1, 1]) {
    mk(sidearmBevelBox(0.0155, 0.016, 0.007, 0.0014), black, sx * 0.01125, 0.084, rz); // shoulders flanking the notch
    mk(
      sidearmBevelBox(0.006, 0.0022, 0.0016, 0.0005),
      neon,
      sx * 0.0085,
      sightY - 0.0026,
      rz + 0.0038,
    ); // neon shoulder bars
  }
  // slim front post near the front of the barrel
  const fz = -0.62;
  mk(sidearmBevelBox(0.012, 0.005, 0.012, 0.001), dark, 0, 0.0535, fz);
  mk(sidearmBevelBox(0.0032, 0.036, 0.0036, 0.0008), black, 0, 0.0735, fz);
  mk(sidearmBevelBox(0.0026, 0.006, 0.0014, 0.0004), neon, 0, sightY - 0.003, fz + 0.0022); // neon tip on the rear face
}
// Scattergun (slot #3): proper open-notch rear iron sight on the receiver, neon bars flanking the notch, paired with a
// slim front post with a glowing neon tip at the barrel tip. Sight line height 0.074.
function addScatterNeonIronSights(g) {
  const dark = getBlenderMat('dark_metal');
  const black = getBlenderMat('matte_black');
  const neon = new THREE.MeshStandardMaterial({
    color: 0x22e8ff,
    emissive: 0x3ff0ff,
    emissiveIntensity: 2.6,
    roughness: 0.25,
    metalness: 0.1,
    toneMapped: false,
  });
  neon.userData.glow = true;
  const mk = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const sightY = 0.074;
  // rear leaf on the receiver, behind the chamber
  const rz = 0.085;
  mk(sidearmBevelBox(0.038, 0.0125, 0.014, 0.0012), dark, 0, 0.05325, rz); // sunk into the receiver top
  for (const sx of [-1, 1]) {
    mk(sidearmBevelBox(0.0145, 0.02, 0.007, 0.0014), black, sx * 0.01075, 0.064, rz);
    mk(
      sidearmBevelBox(0.0056, 0.0022, 0.0016, 0.0005),
      neon,
      sx * 0.008,
      sightY - 0.0026,
      rz + 0.0038,
    );
  }
  // slim front post at the barrel tip, rising from the existing front sight base
  const fz = -0.71;
  mk(sidearmBevelBox(0.0032, 0.014, 0.0036, 0.0008), black, 0, 0.0665, fz);
  mk(sidearmBevelBox(0.0026, 0.0055, 0.0014, 0.0004), neon, 0, sightY - 0.00275, fz + 0.0022);
}
// ================= v5 CYBERPUNK DETAILING PASS: layered panels, exposed pulsing plasma cores / coils,
// neon edge piping, machined vents, micro status LEDs. Every piece is seated into the weapon surface. =================
const WD_ANIM = { core: [], edgeA: [], edgeB: [], led: [], bar: [], sweepTex: [] };
function wdTex(kind) {
  const T = getBlenderTextures();
  if (T[kind]) return T[kind];
  const mk = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    return t;
  };
  // scrolling plasma: bright energy packets with a hot core, flowing along the tube (canvas x -> tube length)
  T.wdPlasma = mk(512, 64, (ctx, w, h) => {
    ctx.fillStyle = '#5a5a5a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const cx = (i + 0.5) * (w / 4);
      for (const off of [-w, 0, w]) {
        const g = ctx.createLinearGradient(cx + off - 70, 0, cx + off + 70, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.55, 'rgba(255,255,255,0.55)');
        g.addColorStop(0.78, 'rgba(255,255,255,1)');
        g.addColorStop(0.86, 'rgba(255,255,255,0.35)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx + off - 70, 0, 140, h);
      }
    }
    // fine plasma filaments
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (const y of [18, 46]) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.09) * 4);
      ctx.stroke();
    }
  });
  // reload recharge sweep: a single bright band travelling along the tube
  T.wdSweep = mk(256, 16, (ctx, w, h) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    for (const off of [-w, 0, w]) {
      const g = ctx.createLinearGradient(off, 0, off + 70, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.9)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(off, 0, 70, h);
    }
  });
  // circuit-trace diagnostic panel: dark board with glowing traces, pads and tiny readout blocks
  T.wdCircuit = mk(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    let s = 777;
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 16; i++) {
      const y0 = 10 + rnd() * (h - 20);
      let x = rnd() * 60;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 + rnd() * 0.45).toFixed(2) + ')';
      ctx.lineWidth = 2 + rnd() * 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      let y = y0;
      while (x < w - 20) {
        const nx = x + 20 + rnd() * 50;
        ctx.lineTo(nx, y);
        if (rnd() > 0.5) {
          const ny = Math.max(8, Math.min(h - 8, y + (rnd() - 0.5) * 50));
          ctx.lineTo(nx + Math.abs(ny - y), ny);
          x = nx + Math.abs(ny - y);
          y = ny;
        } else x = nx;
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + rnd() * 0.5).toFixed(2) + ')';
      ctx.fillRect(rnd() * w, rnd() * h, 6 + rnd() * 14, 3 + rnd() * 5);
    }
  });
  return T[kind];
}
function wdGlowMat(color, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.45),
    emissive: color,
    emissiveIntensity: o.k == null ? 2.4 : o.k,
    roughness: 0.25,
    metalness: 0.05,
    toneMapped: false,
  });
  if (o.map) m.emissiveMap = o.map;
  m.userData.glow = true;
  return m;
}
// sweep overlay material: additive, invisible until a reload sweep passes
function wdSweepMat(color) {
  const m = new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(2.2),
    map: wdTex('wdSweep'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  return m;
}
function wdRegister(m, list, extra) {
  m.userData.wdBase = m.emissiveIntensity;
  Object.assign(m.userData, extra || {});
  WD_ANIM[list].push(m);
  return m;
}
function addWeaponDetailV5(id, g, P) {
  const root = new THREE.Group();
  root.name = 'detailV5';
  g.add(root);
  const dark = getBlenderMat('dark_metal');
  const gun = getBlenderMat('gunmetal');
  const black = getBlenderMat('matte_black');
  const steel = getBlenderMat('silver_metal');
  const add = (geo, mat, x, y, z, par = root) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    par.add(m);
    return m;
  };
  const zcyl = (r, len, seg = 20) => {
    const c = new THREE.CylinderGeometry(r, r, len, seg);
    c.rotateX(Math.PI / 2);
    return c;
  };
  const xc = (geo) => {
    geo.rotateZ(Math.PI / 2);
    return geo;
  };
  // machined bevelled panel (rounded corners), thin along X when side=true
  const panel = (w, h, d, r = 0.002) => {
    const sh = new THREE.Shape();
    const hw = w / 2,
      hh = h / 2;
    r = Math.min(r, hw * 0.9, hh * 0.9);
    sh.moveTo(-hw + r, -hh);
    sh.lineTo(hw - r, -hh);
    sh.quadraticCurveTo(hw, -hh, hw, -hh + r);
    sh.lineTo(hw, hh - r);
    sh.quadraticCurveTo(hw, hh, hw - r, hh);
    sh.lineTo(-hw + r, hh);
    sh.quadraticCurveTo(-hw, hh, -hw, hh - r);
    sh.lineTo(-hw, -hh + r);
    sh.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: Math.min(0.0008, d * 0.3),
      bevelSize: Math.min(0.0008, r * 0.5),
      bevelSegments: 2,
      curveSegments: 6,
    });
    geo.translate(0, 0, -d / 2);
    return geo;
  };
  const sidePanel = (len, h, thick, r) => {
    const geo = panel(len, h, thick, r);
    geo.rotateY(Math.PI / 2); // shape x -> z (length), extrude -> x (thickness)
    return geo;
  };
  // smooth capsule lying along Z (for glowing tubes / plasma segments)
  const capsuleZ = (r, len) => {
    const c = new THREE.CapsuleGeometry(r, len, 4, 16);
    c.rotateX(Math.PI / 2);
    return c;
  };
  const torusZ = (R, tube, seg = 40) => new THREE.TorusGeometry(R, tube, 10, seg);

  // ---------- neon material sets per weapon ----------
  const plasmaTex = wdTex('wdPlasma');
  const mkCore = (col, k, phase) => {
    const m = wdGlowMat(col, { k, map: plasmaTex });
    return wdRegister(m, 'core', { phase });
  };
  const mkEdge = (col, k, list, phase) => wdRegister(wdGlowMat(col, { k }), list, { phase });
  const mkLed = (col, k, idx, mode) => wdRegister(wdGlowMat(col, { k }), 'led', { idx, mode });

  // helper: a recessed glowing plasma channel on a flank: dark inset frame + segmented glowing core + cooling ribs
  const plasmaChannel = (o) => {
    const {
      sx,
      x,
      y,
      z0,
      z1,
      h = 0.012,
      core,
      rib = dark,
      n = 7,
      parent = root,
      frame = black,
      sweep,
    } = o;
    const len = Math.abs(z1 - z0),
      zc = (z0 + z1) / 2;
    // dark recessed frame plate, seated into the flank
    add(sidePanel(len + 0.012, h + 0.008, 0.0036, 0.003), frame, sx * (x - 0.0004), y, zc, parent);
    // raised dark rim lips above and below the recess so the channel reads as machined into the flank
    for (const sy of [-1, 1])
      add(
        capsuleZ(0.0013, len + 0.012, 10),
        gun,
        sx * (x + 0.0012),
        y + sy * (h / 2 + 0.0042),
        zc,
        parent,
      );
    // glowing linear plasma tube running the length (scrolling energy)
    const tube = add(capsuleZ(h * 0.3, len - 0.004), core.tube, sx * (x + 0.002), y, zc, parent);
    // segmented core cells laid over the tube, each with its own phase-shifted pulse
    const segLen = (len - 0.006) / n;
    for (let i = 0; i < n; i++) {
      const z = Math.max(z0, z1) - 0.003 - segLen * (i + 0.5);
      const m = core.seg(i);
      add(sidePanel(segLen * 0.66, h * 0.74, 0.0026, 0.0012), m, sx * (x + 0.0028), y, z, parent);
      if (i < n - 1) {
        // dark cooling rib between segments, seated across the channel
        add(
          sidePanel(segLen * 0.24, h + 0.006, 0.0052, 0.0008),
          rib,
          sx * (x + 0.0016),
          y,
          z - segLen / 2,
          parent,
        );
      }
    }
    if (sweep) {
      const sw = add(
        sidePanel(len - 0.002, h * 0.8, 0.0006, 0.001),
        sweep,
        sx * (x + 0.0036),
        y,
        zc,
        parent,
      );
      sw.renderOrder = 2;
    }
    return tube;
  };
  // helper: thin glowing edge pipe (rounded) along Z on a flank
  const pipeZ = (mat, sx, x, y, z0, z1, r = 0.0011, parent = root) =>
    add(capsuleZ(r, Math.abs(z1 - z0)), mat, sx * x, y, (z0 + z1) / 2, parent);
  // helper: row of micro status LEDs
  const ledRow = (cols, sx, x, y, z0, dz, n, mode = 'chase', r = 0.0016, parent = root) => {
    for (let i = 0; i < n; i++) {
      const m = mkLed(cols[i % cols.length], 2.6, i, mode);
      const led = add(
        xc(new THREE.CylinderGeometry(r, r, 0.0016, 14)),
        m,
        sx * x,
        y,
        z0 + dz * i,
        parent,
      );
      // tiny dark bezel ring seating the LED
      add(
        xc(new THREE.CylinderGeometry(r * 1.55, r * 1.7, 0.001, 14)),
        dark,
        sx * (x - 0.0005),
        y,
        z0 + dz * i,
        parent,
      );
      led.renderOrder = 1;
    }
  };
  // helper: angled machined cooling vent slats
  const vents = (
    sx,
    x,
    y,
    z0,
    n,
    dz,
    len = 0.012,
    h = 0.0022,
    tilt = 0.5,
    parent = root,
    mat = black,
  ) => {
    for (let i = 0; i < n; i++) {
      const v = add(sidePanel(len, h, 0.0018, 0.0006), mat, sx * x, y, z0 - dz * i, parent);
      v.rotation.x = tilt;
    }
  };
  // helper: segmented charge bar (rear receiver), fills with a travelling pulse
  const chargeBar = (cols, sx, x, y, z0, dz, n, vertical = false, parent = root) => {
    add(
      sidePanel(Math.abs(dz) * n + 0.005, vertical ? 0.004 : 0.006, 0.002, 0.001),
      black,
      sx * (x - 0.0004),
      y,
      z0 + (dz * (n - 1)) / 2,
      parent,
    );
    for (let i = 0; i < n; i++) {
      const m = wdRegister(wdGlowMat(cols[i % cols.length], { k: 2.2 }), 'bar', { idx: i, n });
      add(
        sidePanel(Math.abs(dz) * 0.62, vertical ? 0.0024 : 0.0036, 0.0016, 0.0006),
        m,
        sx * (x + 0.0008),
        y,
        z0 + dz * i,
        parent,
      );
    }
  };
  // helper: glowing circuit-trace decal plate on a flank
  const circuitPlate = (mat, sx, x, y, zc, len, h, parent = root) => {
    const geo = new THREE.PlaneGeometry(len, h);
    geo.rotateY((sx * -Math.PI) / 2);
    const m = add(geo, mat, sx * x, y, zc, parent);
    return m;
  };
  const mkCircuit = (col, k, list, phase) => {
    const m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(col).multiplyScalar(k),
      map: wdTex('wdCircuit'),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    m.userData.wdBase = k;
    m.userData.phase = phase;
    m.userData.isBasic = true;
    WD_ANIM[list].push(m);
    return m;
  };

  const CYAN = 0x27e6ff,
    BLUE = 0x3f6bff,
    VIOLET = 0x9a5cff,
    MAGENTA = 0xff3fd0,
    EMERALD = 0x3dff8a,
    AMBER = 0xffa02a,
    ORANGE = 0xff7a1f;

  if (id === 'rifle') {
    // Photon Rifle: electric cyan + violet-blue
    const flank = 0.0242;
    for (const sx of [-1, 1]) {
      const tubeMat = mkCore(BLUE, 2.2, sx);
      const core = {
        tube: tubeMat,
        seg: (i) => mkCore(i % 3 === 2 ? VIOLET : 0x5a8cff, 2.6, i * 0.7 + (sx > 0 ? 0.3 : 0)),
      };
      const sweep = wdSweepMat(CYAN);
      WD_ANIM.sweepTex.push(sweep);
      plasmaChannel({ sx, x: flank, y: 0.02, z0: -0.2, z1: -0.585, h: 0.015, n: 8, core, sweep });
      // crisp cyan edge piping along the upper receiver / handguard bevel and a lower violet seam
      pipeZ(mkEdge(CYAN, 2.8, 'edgeA', sx), sx, 0.0222, 0.0405, -0.15, -0.6, 0.0013);
      // layered bevelled armour plate along the lower handguard flank with a violet neon seam
      add(sidePanel(0.34, 0.014, 0.003, 0.003), gun, sx * (flank + 0.0006), -0.014, -0.39);
      pipeZ(
        mkEdge(VIOLET, 2.4, 'edgeB', sx * 1.3),
        sx,
        flank + 0.0022,
        -0.014,
        -0.24,
        -0.54,
        0.001,
      );
      // machined cooling vents above the plasma channel near the front
      vents(sx, flank + 0.0006, 0.0355, -0.47, 4, 0.026, 0.014, 0.0022, 0.55);
      // circuit-trace diagnostic graphic on the receiver flank
      circuitPlate(
        mkCircuit(CYAN, 1.5, 'edgeA', sx * 0.7),
        sx,
        flank + 0.0004,
        0.012,
        -0.0,
        0.2,
        0.026,
      );
      // micro status LEDs on the receiver side
      ledRow(
        [CYAN, VIOLET, CYAN, 0xff4fd8],
        sx,
        flank + 0.0008,
        0.033,
        0.105,
        -0.018,
        4,
        'chase',
        0.0015,
      );
      // rear charge bar on the receiver flank
      chargeBar(
        [CYAN, CYAN, VIOLET, VIOLET, 0xff4fd8],
        sx,
        flank + 0.0006,
        -0.012,
        0.11,
        -0.011,
        5,
      );
    }
    // glowing concentric muzzle emitter rings
    const mz1 = add(torusZ(0.0145, 0.0016), mkEdge(CYAN, 2.8, 'edgeA', 0.4), 0, 0.004, -0.676);
    const mz2 = add(torusZ(0.0115, 0.0012), mkEdge(VIOLET, 2.6, 'edgeB', 1.1), 0, 0.004, -0.69);
  } else if (id === 'ak') {
    // Arc Cannon: electric cyan + emerald / magenta high voltage
    for (const sx of [-1, 1]) {
      const tubeMat = mkCore(EMERALD, 2.0, sx * 0.5);
      const core = { tube: tubeMat, seg: (i) => mkCore(i % 2 ? EMERALD : 0x7dffb0, 2.7, i * 0.75) };
      const sweep = wdSweepMat(CYAN);
      WD_ANIM.sweepTex.push(sweep);
      plasmaChannel({
        sx,
        x: 0.0212,
        y: 0.006,
        z0: -0.25,
        z1: -0.72,
        h: 0.014,
        n: 9,
        core,
        sweep,
        rib: gun,
      });
      // twin side rail piping: cyan above, magenta below
      pipeZ(mkEdge(CYAN, 2.6, 'edgeA', sx), sx, 0.0205, 0.03, -0.23, -0.74, 0.0011);
      pipeZ(mkEdge(MAGENTA, 2.4, 'edgeB', sx * 1.4), sx, 0.0265, -0.017, -0.25, -0.7, 0.0009);
      // recessed heat-sink fins on the receiver flank
      for (let i = 0; i < 5; i++)
        add(sidePanel(0.003, 0.02, 0.0026, 0.0006), steel, sx * 0.0286, 0.012, -0.0 - i * 0.012);
      circuitPlate(mkCircuit(EMERALD, 1.4, 'edgeB', sx), sx, 0.0284, 0.0, -0.06, 0.1, 0.03);
      ledRow([CYAN, EMERALD, MAGENTA, CYAN, EMERALD], sx, 0.0286, 0.036, 0.1, -0.02, 5, 'level');
    }
  } else if (id === 'shotgun') {
    // Scattergun: hot magenta + cool cyan
    for (const sx of [-1, 1]) {
      const tubeMat = mkCore(MAGENTA, 2.6, sx);
      const core = {
        tube: tubeMat,
        seg: (i) => mkCore(i % 3 === 0 ? 0xff7ae0 : MAGENTA, 2.8, i * 0.8),
      };
      const sweep = wdSweepMat(0xff9ae8);
      WD_ANIM.sweepTex.push(sweep);
      plasmaChannel({
        sx,
        x: 0.0212,
        y: 0.0215,
        z0: -0.18,
        z1: -0.69,
        h: 0.012,
        n: 10,
        core,
        sweep,
      });
      pipeZ(mkEdge(CYAN, 2.5, 'edgeA', sx), sx, 0.0214, 0.0345, -0.18, -0.7, 0.0009);
      // receiver diagnostic LED pips + circuit graphic
      ledRow([MAGENTA, CYAN, MAGENTA, CYAN], sx, 0.0224, 0.033, 0.06, -0.017, 4, 'chase', 0.0015);
      circuitPlate(mkCircuit(MAGENTA, 1.3, 'edgeB', sx * 1.2), sx, 0.0224, 0.0, -0.03, 0.17, 0.028);
      // cyan edge piping along the receiver lower seam
      pipeZ(mkEdge(CYAN, 2.2, 'edgeA', sx * 0.6), sx, 0.0224, -0.02, 0.1, -0.15, 0.0009);
    }
    // pump-grip ribbing with cyan edge piping (moves with the pump)
    if (P.pump) {
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 7; i++) {
          const z = -0.355 - i * 0.024;
          add(sidePanel(0.006, 0.03, 0.003, 0.0012), gun, sx * 0.0292, -0.02, z, P.pump);
        }
        pipeZ(mkEdge(CYAN, 2.4, 'edgeA', sx), sx, 0.0302, -0.036, -0.35, -0.52, 0.0009, P.pump);
      }
    }
    // glowing muzzle shroud trim
    add(torusZ(0.0175, 0.0015), mkEdge(MAGENTA, 2.8, 'edgeB', 0.2), 0, 0.016, -0.742);
    add(torusZ(0.014, 0.0011), mkEdge(CYAN, 2.6, 'edgeA', 1.4), 0, 0.016, -0.752);
  } else if (id === 'pistol') {
    // Ion Sidearm: hot orange/amber + electric cyan. Slide details ride with the slide.
    const S = P.slide || g;
    for (const sx of [-1, 1]) {
      // dual-tone panel-line circuit trim along the slide flank
      pipeZ(mkEdge(ORANGE, 2.6, 'edgeB', sx), sx, 0.0154, 0.0415, 0.05, -0.125, 0.0008, S);
      pipeZ(mkEdge(CYAN, 2.6, 'edgeA', sx * 1.1), sx, 0.0156, 0.0215, 0.05, -0.13, 0.0008, S);
      // machined slide serrations at the rear of the slide
      for (let i = 0; i < 6; i++) {
        const v = add(
          sidePanel(0.0022, 0.017, 0.0012, 0.0005),
          black,
          sx * 0.0156,
          0.032,
          0.044 - i * 0.0062,
          S,
        );
        v.rotation.x = -0.25;
      }
      // recessed micro status LEDs on the rear slide shoulder
      ledRow([ORANGE, CYAN, ORANGE], sx, 0.0158, 0.0365, 0.0, -0.012, 3, 'blink', 0.0012, S);
      // circuit-trace etching on the forward slide flank
      circuitPlate(mkCircuit(CYAN, 1.2, 'edgeA', sx), sx, 0.0158, 0.032, -0.085, 0.07, 0.014, S);
      // frame: cyan lower trim and amber accent pips
      pipeZ(mkEdge(CYAN, 2.2, 'edgeA', sx * 0.4), sx, 0.0144, 0.004, 0.02, -0.12, 0.0007);
    }
    // recharge sweep over the side plasma bar (frame flank)
    for (const sx of [-1, 1]) {
      const sweep = wdSweepMat(0xffd9a0);
      WD_ANIM.sweepTex.push(sweep);
      const sw = add(sidePanel(0.07, 0.006, 0.0006, 0.001), sweep, sx * 0.0186, 0.004, -0.05);
      sw.renderOrder = 2;
    }
  } else if (id === 'sniper') {
    // Lancer Beam Rifle: deep violet + electric cyan railgun
    for (const sx of [-1, 1]) {
      const tubeMat = mkCore(VIOLET, 2.2, sx);
      const core = { tube: tubeMat, seg: (i) => mkCore(i % 2 ? 0xb58cff : VIOLET, 2.7, i * 0.65) };
      const sweep = wdSweepMat(0xc8b0ff);
      WD_ANIM.sweepTex.push(sweep);
      // twin accelerator coil rows: upper and lower
      plasmaChannel({
        sx,
        x: 0.0232,
        y: 0.025,
        z0: -0.25,
        z1: -0.47,
        h: 0.0105,
        n: 6,
        core,
        sweep,
      });
      const core2 = {
        tube: mkCore(0x6f7dff, 2.2, sx + 1),
        seg: (i) => mkCore(i % 2 ? CYAN : 0x6f7dff, 2.6, i * 0.65 + 0.4),
      };
      plasmaChannel({
        sx,
        x: 0.0232,
        y: -0.014,
        z0: -0.25,
        z1: -0.47,
        h: 0.0105,
        n: 6,
        core: core2,
      });
      // cyan / violet edge piping along receiver chamfers
      pipeZ(mkEdge(CYAN, 2.6, 'edgeA', sx), sx, 0.0234, 0.0395, 0.14, -0.47, 0.001);
      pipeZ(mkEdge(VIOLET, 2.3, 'edgeB', sx * 1.2), sx, 0.0234, -0.034, -0.02, -0.45, 0.0009);
      vents(sx, 0.0236, 0.006, -0.06, 4, 0.022, 0.012, 0.002, 0.6);
      circuitPlate(mkCircuit(VIOLET, 1.4, 'edgeB', sx), sx, 0.0234, 0.006, 0.08, 0.12, 0.03);
      // forward barrel glow now lives in recessed linear accelerator slits (addLancerV6)
    }
    // rear charge-level indicator bars on the receiver flank (left side, behind the bolt)
    for (const sx of [-1, 1])
      chargeBar([CYAN, CYAN, VIOLET, VIOLET, VIOLET], sx, 0.0236, -0.012, 0.135, -0.012, 5);
  } else if (id === 'gl') {
    // Plasma Mortar: solar amber/orange + hot magenta/cyan, barrel details ride with the barrel
    const B = P.barrel || g;
    for (const sx of [-1, 1]) {
      const tubeMat = mkCore(AMBER, 2.4, sx);
      const core = { tube: tubeMat, seg: (i) => mkCore(i % 2 ? ORANGE : 0xffc25a, 2.8, i * 0.8) };
      const sweep = wdSweepMat(0xffe0a0);
      WD_ANIM.sweepTex.push(sweep);
      plasmaChannel({
        sx,
        x: 0.0345,
        y: -0.002,
        z0: -0.05,
        z1: -0.4,
        h: 0.016,
        n: 8,
        core,
        sweep,
        parent: B,
        rib: gun,
      });
      // heavy industrial rail trim
      pipeZ(mkEdge(MAGENTA, 2.4, 'edgeB', sx), sx, 0.0245, 0.04, -0.04, -0.41, 0.0012, B);
      pipeZ(mkEdge(CYAN, 2.4, 'edgeA', sx * 1.3), sx, 0.03, -0.024, -0.05, -0.4, 0.001, B);
      ledRow([AMBER, MAGENTA, CYAN, AMBER], sx, 0.0276, 0.036, 0.13, -0.02, 4, 'level', 0.0017);
      circuitPlate(mkCircuit(AMBER, 1.3, 'edgeB', sx), sx, 0.0276, 0.0, 0.07, 0.14, 0.03);
    }
    // dark armoured cage ribs arching over the barrel top
    for (let i = 0; i < 6; i++) {
      const z = -0.07 - i * 0.058;
      const rib = add(
        new THREE.TorusGeometry(0.0365, 0.0026, 8, 28, Math.PI),
        gun,
        0,
        -0.002,
        z,
        B,
      );
      rib.rotation.z = 0; // upper half arch
    }
    // glowing concentric muzzle rings
    add(torusZ(0.0275, 0.0018), mkEdge(AMBER, 2.8, 'edgeB', 0.3), 0, -0.002, -0.432, B);
    add(torusZ(0.0225, 0.0014), mkEdge(MAGENTA, 2.6, 'edgeA', 1.2), 0, -0.002, -0.44, B);
  }
}
// Lancer Beam Rifle v6: grounded tactical sci-fi top and barrel hardware matching the Photon Rifle / Arc Cannon family.
function addLancerV6(g) {
  const root = new THREE.Group();
  root.name = 'lancerV6';
  g.add(root);
  const dark = getBlenderMat('dark_metal');
  const gun = getBlenderMat('gunmetal');
  const black = getBlenderMat('matte_black');
  const steel = getBlenderMat('silver_metal');
  const grey = getBlenderMat('sniper_grey');
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    root.add(m);
    return m;
  };
  // chamfered prism running along Z (octagonal cross-section)
  const octZ = (w, h, len, c, cx, cy, cz, mat = gun) => {
    const hw = w / 2,
      hh = h / 2;
    c = Math.min(c, hw * 0.9, hh * 0.9);
    const sh = new THREE.Shape();
    sh.moveTo(-hw + c, -hh);
    sh.lineTo(hw - c, -hh);
    sh.lineTo(hw, -hh + c);
    sh.lineTo(hw, hh - c);
    sh.lineTo(hw - c, hh);
    sh.lineTo(-hw + c, hh);
    sh.lineTo(-hw, hh - c);
    sh.lineTo(-hw, -hh + c);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
    geo.translate(0, 0, -len / 2);
    return add(geo, mat, cx, cy, cz);
  };
  // thin chamfered plate lying flat (facing up)
  const plateXZ = (w, len, t, c, cx, cy, cz, mat = gun) => {
    const hw = w / 2,
      hl = len / 2;
    c = Math.min(c, hw * 0.9, hl * 0.9);
    const sh = new THREE.Shape();
    sh.moveTo(-hw + c, -hl);
    sh.lineTo(hw - c, -hl);
    sh.lineTo(hw, -hl + c);
    sh.lineTo(hw, hl - c);
    sh.lineTo(hw - c, hl);
    sh.lineTo(-hw + c, hl);
    sh.lineTo(-hw, hl - c);
    sh.lineTo(-hw, -hl + c);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, -t / 2, 0);
    return add(geo, mat, cx, cy, cz);
  };
  const VIOLET = 0x9a5cff,
    CYAN = 0x27e6ff;
  const plasmaTex = wdTex('wdPlasma');
  const slitMat = (col, k, phase) =>
    wdRegister(wdGlowMat(col, { k, map: plasmaTex }), 'core', { phase });

  // ================= 1. sculpted top: stepped Picatinny spine on the upper receiver =================
  const railBase = (z0, z1, w) => {
    const zc = (z0 + z1) / 2,
      len = Math.abs(z1 - z0);
    plateXZ(w, len, 0.0035, 0.003, 0, 0.0432, zc, dark);
    octZ(w - 0.003, 0.0062, len, 0.0018, 0, 0.0478, zc, gun);
  };
  const railSlots = (z0, z1, step) => {
    for (let z = z0 + 0.006; z <= z1 - 0.005; z += step) {
      // shallow dark cross-slot cut into the rail top (narrower than the rail so the rail sides stay continuous)
      add(new THREE.BoxGeometry(0.0175, 0.0014, 0.0052), black, 0, 0.0504, z);
    }
  };
  // (the stretch between the scope mounts is left as the plain receiver deck; a slotted rail there read as a floating ladder under the scope)
  railBase(-0.488, -0.258, 0.022);
  railSlots(-0.488, -0.258, 0.0175);
  // chamfered upper receiver shoulder plates flanking the rail + stepped cooling-rib segments
  for (const sx of [-1, 1]) {
    const sh1 = add(new THREE.BoxGeometry(0.006, 0.009, 0.2), gun, sx * 0.0205, 0.0405, -0.16);
    sh1.rotation.z = sx * 0.62;
    add(new THREE.BoxGeometry(0.0035, 0.004, 0.19), dark, sx * 0.0228, 0.0355, -0.16);
    for (let i = 0; i < 6; i++)
      add(new THREE.BoxGeometry(0.0042, 0.0065, 0.009), dark, sx * 0.0232, 0.033, -0.34 + i * 0.03);
  }

  // ================= 2. scope: rail riser clamps and chamfered mounting rings =================
  for (const zc of [-0.21, 0.12]) {
    octZ(0.03, 0.03, 0.034, 0.004, 0, 0.056, zc, dark);
    add(new THREE.BoxGeometry(0.034, 0.004, 0.038), gun, 0, 0.0435, zc);
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(0.0055, 0.03, 0.024), gun, sx * 0.0245, 0.0915, zc);
      const bolt = add(
        new THREE.CylinderGeometry(0.0028, 0.0028, 0.0035, 6),
        steel,
        sx * 0.0282,
        0.083,
        zc,
      );
      bolt.rotation.z = Math.PI / 2;
    }
    octZ(0.04, 0.008, 0.024, 0.003, 0, 0.1165, zc, gun);
    add(new THREE.BoxGeometry(0.006, 0.0022, 0.025), dark, 0, 0.1202, zc);
  }
  // stepped ribbed spine along the top of the scope tube between the rings
  plateXZ(0.016, 0.29, 0.003, 0.002, 0, 0.1128, -0.045, dark);
  for (let z = -0.175; z <= 0.088; z += 0.0165) {
    if (z > -0.085 && z < -0.045) continue;
    add(new THREE.BoxGeometry(0.019, 0.0034, 0.0072), gun, 0, 0.1158, z);
  }
  for (const sx of [-1, 1]) {
    const st = add(new THREE.BoxGeometry(0.0032, 0.0075, 0.29), gun, sx * 0.0185, 0.1015, -0.045);
    st.rotation.z = sx * 0.7;
  }

  // ================= 3. vented upper barrel shroud with recessed plasma channel =================
  const BY = 0.004;
  octZ(0.04, 0.038, 0.34, 0.007, 0, BY, -0.675, gun);
  plateXZ(0.022, 0.33, 0.004, 0.002, 0, BY + 0.0205, -0.675, dark);
  for (let i = 0; i < 9; i++) {
    const z = -0.525 - i * 0.0365;
    octZ(0.026, 0.006, 0.016, 0.0022, 0, BY + 0.0245, z, grey);
  }
  add(
    new THREE.BoxGeometry(0.0032, 0.0012, 0.31),
    slitMat(VIOLET, 2.2, 0.5),
    0,
    BY + 0.0228,
    -0.675,
  );
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.0022, 0.017, 0.31), black, sx * 0.0202, BY, -0.672);
    for (let i = 0; i < 6; i++) {
      const z = -0.535 - i * 0.052;
      add(new THREE.BoxGeometry(0.003, 0.02, 0.006), dark, sx * 0.0208, BY, z - 0.026);
    }
    for (let i = 0; i < 6; i++) {
      const z = -0.535 - i * 0.052;
      const col = i % 2 ? CYAN : VIOLET;
      add(
        new THREE.BoxGeometry(0.0016, 0.0042, 0.034),
        slitMat(col, 2.6, i * 0.7 + (sx > 0 ? 0.3 : 0)),
        sx * 0.0212,
        BY,
        z,
      );
    }
    const lt = add(
      new THREE.BoxGeometry(0.003, 0.006, 0.33),
      dark,
      sx * 0.0175,
      BY - 0.0185,
      -0.675,
    );
    lt.rotation.z = sx * 0.78;
  }
  octZ(0.046, 0.044, 0.018, 0.008, 0, BY, -0.5, dark);

  // ================= 4. split parallel rail emitter muzzle (upper + lower magnetic rail prongs, open sides) =================
  octZ(0.042, 0.04, 0.016, 0.008, 0, BY, -0.85, dark);
  for (const sy of [-1, 1]) {
    // angular rail prong with a bevelled, slightly narrower end cap
    octZ(0.028, 0.0105, 0.086, 0.0032, 0, BY + sy * 0.0155, -0.897, gun);
    octZ(0.023, 0.008, 0.01, 0.003, 0, BY + sy * 0.0155, -0.942, dark);
    // recessed accelerator slit along the inner face of each prong
    add(
      new THREE.BoxGeometry(0.016, 0.0012, 0.064),
      slitMat(sy > 0 ? CYAN : VIOLET, 2.8, sy),
      0,
      BY + sy * 0.0098,
      -0.898,
    );
    // heat-sink ribs across the outer face of each prong
    for (let i = 0; i < 4; i++)
      add(
        new THREE.BoxGeometry(0.02, 0.0018, 0.0045),
        dark,
        0,
        BY + sy * 0.0212,
        -0.872 - i * 0.017,
      );
    // recessed linear neon slit on each flank of each prong
    for (const sx of [-1, 1])
      add(
        new THREE.BoxGeometry(0.0012, 0.0026, 0.05),
        slitMat(sy > 0 ? CYAN : VIOLET, 2.4, sx + sy),
        sx * 0.0142,
        BY + sy * 0.0155,
        -0.9,
      );
  }
  // short side posts at the root of the emitter only, so the channel between the prongs stays open to both sides
  for (const sx of [-1, 1]) octZ(0.0045, 0.034, 0.014, 0.0018, sx * 0.0135, BY, -0.862, dark);
  // faceted focusing aperture recessed at the back of the emitter channel
  octZ(0.018, 0.018, 0.005, 0.005, 0, BY, -0.857, black);
  const apt = new THREE.CylinderGeometry(0.004, 0.004, 0.003, 6);
  apt.rotateX(Math.PI / 2);
  apt.rotateZ(Math.PI / 6);
  add(apt, slitMat(CYAN, 3.0, 0.2), 0, BY, -0.8605);
}
function buildBlenderWeapon(id, model = id) {
  const g = new THREE.Group();
  const P = {};
  const wData = BLENDER_DATA.weapons[model];
  for (const grpName in wData) {
    const target = grpName === 'body' ? g : (P[grpName] = new THREE.Group());
    if (grpName !== 'body') g.add(target);
    for (const part of wData[grpName]) {
      const geo = decodeBlenderGeo(part, model + '_' + grpName + '_' + part.m);
      const m = new THREE.Mesh(geo, getBlenderMat(part.m));
      if (geo.userData.bakedUV && typeof enableDetailIfBaked === 'function') enableDetailIfBaked(m, geo.userData.bakedUV);
      target.add(m);
    }
  }
  if (P.shell) P.shell.visible = false;
  // Slot #1 Photon Rifle uses the charcoal circuit-trace rifle (model 'ak'); drop its old opaque yellow-lens box optic.
  if (id === 'rifle' && model === 'ak') {
    const inOptic = (q) => q[1] > 0.0585 && q[2] > -0.137 && q[2] < -0.034 && Math.abs(q[0]) < 0.03;
    g.traverse((o) => {
      if (o.isMesh) stripBlenderTris(o, inOptic);
    });
    for (const k in P)
      P[k].traverse((o) => {
        if (o.isMesh) stripBlenderTris(o, inOptic);
      });
    // also drop the hooded front-sight ring near the muzzle so nothing sits in the sight picture
    const inFront = (q) => q[1] > 0.0585 && q[2] > -0.552 && q[2] < -0.508;
    g.traverse((o) => {
      if (o.isMesh) stripBlenderTris(o, inFront);
    });
    addDigitalReflexSight(g);
  }
  // Lancer v6: drop the cartoony helical neon coils wrapped around the exposed barrel and the glowing disc on the muzzle cap.
  // They are replaced by the angular shroud, recessed accelerator slits and split rail emitter added in addLancerV6.
  if (id === 'sniper') {
    const isCoil = (q) => q[2] < -0.47 && q[2] > -0.885 && q[1] < 0.05;
    const isTipDisc = (q) => q[2] < -0.905 && q[1] < 0.05;
    g.traverse((o) => {
      if (!o.isMesh) return;
      const mt = o.material;
      if (mt === getBlenderMat('glow_cyan') || mt === getBlenderMat('glow_white'))
        stripBlenderTris(o, (q) => isCoil(q) || isTipDisc(q));
    });
  }
  if (model === 'pistol' && P.slide) addSidearmDotSights(P.slide);
  if (id === 'ak') addArcNeonIronSights(g);
  if (id === 'shotgun') addScatterNeonIronSights(g);
  // Extra machined mechanical detail accents (Picatinny rail lugs, cooling fins, emitter collars)
  {
    const dm = getBlenderMat('dark_metal');
    const gm = getBlenderMat('gunmetal');
    const sm = getBlenderMat('silver_metal');
    const addD = (geo, mat, x, y, z, par = g) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      par.add(m);
      return m;
    };
    if (id === 'rifle') {
      // Picatinny rail notches forward of the reflex sight + side cooling vents + machined muzzle collar
      for (let z = -0.17; z >= -0.46; z -= 0.022)
        addD(new THREE.BoxGeometry(0.021, 0.0038, 0.009), dm, 0, 0.0565, z);
      for (const sx of [-1, 1]) {
        for (let z = -0.24; z >= -0.48; z -= 0.032)
          addD(new THREE.BoxGeometry(0.0035, 0.013, 0.014), gm, sx * 0.0265, 0.018, z);
      }
      const mc = addD(new THREE.CylinderGeometry(0.0155, 0.0165, 0.028, 16), sm, 0, 0.004, -0.66);
      mc.rotation.x = Math.PI / 2;
    } else if (id === 'ak') {
      // Side heat-sink fins + top rail notches on Arc Cannon
      for (let z = -0.18; z >= -0.46; z -= 0.024)
        addD(new THREE.BoxGeometry(0.02, 0.0038, 0.009), dm, 0, 0.057, z);
      for (const sx of [-1, 1]) {
        for (let z = -0.26; z >= -0.58; z -= 0.038)
          addD(new THREE.BoxGeometry(0.004, 0.018, 0.014), sm, sx * 0.028, 0.014, z);
      }
    } else if (id === 'shotgun') {
      // Machined barrel heat-shield ribs + side receiver bolts on Scattergun
      for (let z = -0.16; z >= -0.58; z -= 0.034)
        addD(new THREE.BoxGeometry(0.024, 0.0035, 0.011), dm, 0, 0.047, z);
      for (const sx of [-1, 1]) {
        for (const z of [-0.04, 0.02, 0.08]) {
          const b = addD(
            new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 8),
            sm,
            sx * 0.026,
            0.008,
            z,
          );
          b.rotation.z = Math.PI / 2;
        }
      }
    } else if (id === 'sniper') {
      // Lancer barrel hardware is built in addLancerV6 (angular shroud + split rail emitter), no round collars.
    }
  }
  const cfg = {
    rifle: {
      mz: [0, 0.004, -0.72],
      ej: [0.028, 0.018, -0.02],
      sightY: 0.089,
      rearZ: -0.04,
      flash: 1.0,
      rh: [0, -0.102, 0.118, -0.28],
      lh: [0, -0.058, -0.34, 0, 0, 0, g],
    },
    ak: {
      mz: [0, 0.014, -0.88],
      ej: [0.025, 0.03, -0.02],
      sightY: 0.092,
      rearZ: 0.07,
      flash: 0.9,
      rh: [0, -0.108, 0.108, -0.34],
      lh: [0, -0.056, -0.34, 0, 0, 0, g],
    },
    shotgun: {
      mz: [0, 0.016, -0.79],
      ej: [0.025, 0.01, 0.0],
      sightY: 0.074,
      rearZ: 0.085,
      flash: 1.5,
      rh: [0, -0.104, 0.115, -0.32],
      lh: [0, -0.044, -0.44, 0, 0, 0, P.pump],
    },
    pistol: {
      mz: [0, 0.028, -0.16],
      ej: [0.018, 0.035, -0.02],
      sightY: 0.0635,
      rearZ: 0.066,
      flash: 0.55,
      rh: [0, -0.07, 0.065, 0.3],
      lh: null,
    },
    sniper: {
      mz: [0, 0.004, -0.92],
      ej: [0.025, 0.02, -0.02],
      sightY: 0.092,
      rearZ: 0.15,
      flash: 1.3,
      rh: [0, -0.108, 0.112, -0.34],
      lh: [0, -0.056, -0.3, 0, 0, 0, g],
    },
    gl: {
      mz: [0, -0.002, -0.44],
      ej: [0, 0.03, 0.05],
      sightY: 0.118,
      rearZ: 0.032,
      flash: 1.0,
      rh: [0, -0.108, 0.105, -0.3],
      lh: [0.025, -0.07, -0.34, 0, 0, -0.2, P.barrel],
      mzParent: P.barrel,
    },
  }[id];
  if (model === 'pistol') P.mag = null;
  if (model === 'rifle' || model === 'ak') {
    P.chandle = new THREE.Group();
    g.add(P.chandle);
  }
  if (id === 'sniper') {
    P.handle = new THREE.Group();
    if (P.bolt) P.bolt.add(P.handle);
    else g.add(P.handle);
  }
  const mz = new THREE.Object3D();
  mz.position.set(...cfg.mz);
  (cfg.mzParent || g).add(mz);
  const ej = new THREE.Object3D();
  ej.position.set(...cfg.ej);
  g.add(ej);
  attachBlenderGlove(g, 'right', cfg.rh[0], cfg.rh[1], cfg.rh[2], cfg.rh[3], 0, 0, 1.0);
  if (cfg.lh) {
    attachBlenderGlove(
      cfg.lh[6],
      'left',
      cfg.lh[0],
      cfg.lh[1],
      cfg.lh[2],
      cfg.lh[3],
      cfg.lh[4],
      cfg.lh[5],
      1.0,
    );
  }
  addWeaponDetailV5(id, g, P);
  if (id === 'sniper') addLancerV6(g);
  return {
    g,
    P,
    muzzle: mz,
    eject: ej,
    sightY: cfg.sightY,
    rearZ: cfg.rearZ,
    flash: cfg.flash,
    isBlender: true,
  };
}
const VM_BUILD = {
  // Models swapped: slot #1 Photon Rifle carries the charcoal circuit rifle, slot #2 Arc Cannon the triple-emitter rifle.
  rifle: () => buildBlenderWeapon('rifle', 'ak'),
  ak: () => buildBlenderWeapon('ak', 'rifle'),
  shotgun: () => buildBlenderWeapon('shotgun'),
  pistol: () => buildBlenderWeapon('pistol'),
  sniper: () => buildBlenderWeapon('sniper'),
  gl: () => buildBlenderWeapon('gl'),
};
const vm = new THREE.Group();
wScene.add(vm);
const flashMat = new THREE.MeshBasicMaterial({
  map: TEX.flash,
  color: new THREE.Color().setRGB(2.2, 1.7, 0.8),
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});
// weapon definitions: gameplay + view
const WDEF = [
  {
    id: 'rifle',
    name: 'PHOTON RIFLE',
    short: 'PHOTON',
    mode: 'AUTO',
    auto: true,
    cd: 60 / 630,
    mag: 30,
    res0: 150,
    resMax: 240,
    reload: 1.95,
    dmg: 30,
    hdmg: 95,
    spHip: 0.012,
    spAds: 0.0006,
    bloomAdd: 0.004,
    bloomMax: 0.028,
    recV: 0.011,
    recH: 0.004,
    adsFov: 52,
    adsDist: 0.28,
    hip: [0.17, -0.19, -0.42],
    kick: 0.045,
    sound: 'rifle',
  },
  {
    id: 'ak',
    name: 'ARC CANNON',
    short: 'ARC',
    mode: 'CHAIN ARC',
    auto: true,
    cd: 0.1,
    mag: 30,
    res0: 120,
    resMax: 210,
    reload: 2.2,
    dmg: 45, // 1.5x the Photon Rifle's 30
    hdmg: 142.5, // 1.5x the Photon Rifle's 95
    spHip: 0.016,
    spAds: 0.001,
    bloomAdd: 0.007,
    bloomMax: 0.045,
    recV: 0.024,
    recH: 0.007,
    adsFov: 54,
    adsDist: 0.28,
    hip: [0.17, -0.19, -0.4],
    kick: 0.06,
    sound: 'ak',
  },
  {
    id: 'shotgun',
    name: 'SCATTER LASER',
    short: 'SCATTER',
    mode: 'SPREAD',
    auto: false,
    cd: 0.85,
    mag: 6,
    res0: 30,
    resMax: 48,
    reload: 0.5,
    shell: true,
    pellets: 9,
    dmg: 120 / 9, // 9 pellets x 13.33 = 120 at close range = 4x the Photon Rifle's 30
    hdmg: (120 / 9) * 2.1, // same headshot ratio as before (about 2.1x body)
    spHip: 0.055,
    spAds: 0.04,
    bloomAdd: 0,
    bloomMax: 0,
    recV: 0.07,
    recH: 0.01,
    adsFov: 62,
    adsDist: 0.28,
    hip: [0.17, -0.19, -0.4],
    kick: 0.1,
    sound: 'shotgun',
    range: 40,
  },
  {
    id: 'pistol',
    name: 'ION SIDEARM',
    short: 'ION',
    mode: 'SEMI',
    auto: false,
    drawSpeed: 2, // QuickDraw: the whole swap-in (holster + draw) runs 2x as fast as other weapons (0.18 s vs 0.36 s)
    cd: 0.14,
    mag: 15,
    res0: 60,
    resMax: 150,
    reload: 1.45,
    dmg: 27,
    hdmg: 85,
    spHip: 0.009,
    spAds: 0.0008,
    bloomAdd: 0.006,
    bloomMax: 0.025,
    recV: 0.02,
    recH: 0.006,
    adsFov: 62,
    adsDist: 0.28,
    hip: [0.12, -0.12, -0.34],
    kick: 0.04,
    sound: 'pistol',
    range: 90,
  },
  {
    id: 'sniper',
    name: 'LANCER BEAM RIFLE',
    short: 'LANCER',
    mode: 'ANTI-ARMOUR BEAM',
    auto: false,
    cd: 1.25,
    mag: 5,
    res0: 20,
    resMax: 30,
    reload: 3.0,
    dmg: 150,
    hdmg: 500,
    spHip: 0.03,
    spAds: 0,
    bloomAdd: 0,
    bloomMax: 0,
    recV: 0.05,
    recH: 0.004,
    adsFov: 13,
    adsDist: 0.3,
    hip: [0.17, -0.19, -0.42],
    kick: 0.09,
    sound: 'sniper',
    scope: true,
  },
  {
    id: 'gl',
    name: 'PLASMA MORTAR',
    short: 'MORTAR',
    mode: 'PLASMA ARC',
    auto: false,
    cd: 0.5,
    mag: 1,
    res0: 8,
    resMax: 18,
    reload: 2.2,
    dmg: 0,
    hdmg: 0,
    spHip: 0,
    spAds: 0,
    bloomAdd: 0,
    bloomMax: 0,
    recV: 0.035,
    recH: 0.004,
    adsFov: 62,
    adsDist: 0.28,
    hip: [0.17, -0.19, -0.42],
    kick: 0.08,
    sound: 'gl',
    launcher: true,
  },
];
WDEF.forEach((w, i) => {
  w.key = i + 1;
  w.color = PAL[w.id].c;
  w.fm = flashMat.clone();
  w.fm.color = new THREE.Color(PAL[w.id].glow).multiplyScalar(2.6);
  const b = VM_BUILD[w.id]();
  if (!b.isBlender) addNeon(w.id, b);
  // Lancer: no glowing sphere + torus at the muzzle tip; its faceted focusing aperture is part of addLancerV6.
  if (w.id !== 'sniper') addEmitter(w.id, b);
  w.vm = b;
  b.g.visible = false;
  vm.add(b.g);
  b.g.userData.rest = {};
  w.ads = new V3(0, -b.sightY, -(w.adsDist + b.rearZ * 0 + b.rearZ) + 0);
  w.ads.z = -w.adsDist - b.rearZ;
  w.hipV = new V3(...w.hip);
  const fl = new THREE.Group();
  fl.visible = false;
  b.muzzle.add(fl);
  b.flashG = fl;
  const s = b.flash;
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(0.2 * s, 0.2 * s), w.fm);
  fl.add(f1);
  const f2 = new THREE.Mesh(new THREE.PlaneGeometry(0.09 * s, 0.34 * s), w.fm);
  f2.rotation.y = Math.PI / 2;
  f2.position.z = -0.08 * s;
  fl.add(f2);
  const f3 = f2.clone();
  f3.rotation.set(0, Math.PI / 2, Math.PI / 2);
  fl.add(f3);
  w.mag_ = w.mag;
  w.st = { mag: w.mag, res: w.res0 };
});
// ejected casings in viewmodel space
const casings = [];
const casGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.02, 6);
for (let i = 0; i < 10; i++) {
  const m = new THREE.Mesh(casGeo, WM.brass);
  m.visible = false;
  wScene.add(m);
  casings.push({ m, v: new V3(), life: 0 });
}
const _ejv = new V3();
function ejectCasing(w) {
  /* energy weapons: no casings */
}
function updateCasings(dt) {
  for (const c of casings) {
    if (c.life <= 0) continue;
    c.life -= dt;
    c.v.y -= 6 * dt;
    c.m.position.addScaledVector(c.v, dt);
    c.m.rotation.x += 12 * dt;
    c.m.rotation.z += 9 * dt;
    if (c.life <= 0) c.m.visible = false;
  }
}
// v5 detail animation: scrolling plasma waves, per-segment travelling pulses, dual-phase edge breathing,
// twinkling diagnostic LEDs, filling charge bars, firing surges and reload recharge sweeps.
function updateWeaponDetailV5(dt, time, surge, speed, reloading) {
  const A = WD_ANIM;
  const tex = BLENDER_TEX;
  if (tex && tex.wdPlasma) {
    tex.wdPlasma.offset.x = (tex.wdPlasma.offset.x + dt * speed * 0.55) % 1;
  }
  // reload progress -> recharge sweep position along the tubes
  let rp = -1;
  if (reloading && typeof gun !== 'undefined' && gun.reloadDur > 0)
    rp = Math.max(0, Math.min(1, gun.reloadT / gun.reloadDur));
  for (const m of A.sweepTex) {
    if (rp < 0) {
      m.opacity += (0 - m.opacity) * Math.min(1, dt * 8);
    } else {
      m.opacity = 0.85;
      m.map.offset.x = 1 - rp * 1.2;
    }
  }
  for (const m of A.core) {
    const ph = m.userData.phase || 0;
    // travelling energy pulse running forward along the segments
    const travel = 0.5 + 0.5 * Math.sin(time * (5.0 + surge * 6) - ph * 1.4);
    const fine = 0.5 + 0.5 * Math.sin(time * 11 - ph * 2.2);
    m.emissiveIntensity =
      m.userData.wdBase * (0.7 + 0.45 * travel + 0.12 * fine) +
      surge * 1.1 +
      (rp >= 0 ? 0.5 * Math.max(0, Math.sin(rp * Math.PI)) : 0);
  }
  for (const m of A.edgeA) {
    const ph = m.userData.phase || 0;
    const w = 0.86 + 0.2 * Math.sin(time * 2.6 + ph) + 0.06 * Math.sin(time * 7.3 + ph * 2);
    setWd(m, m.userData.wdBase * w + surge * 0.7);
  }
  for (const m of A.edgeB) {
    const ph = m.userData.phase || 0;
    // secondary accent breathes in counterpoint to the cyan primary
    const w = 0.84 + 0.24 * Math.sin(time * 2.6 + Math.PI + ph) + 0.07 * Math.sin(time * 5.1 - ph);
    setWd(m, m.userData.wdBase * w + surge * 0.6);
  }
  for (const m of A.led) {
    const i = m.userData.idx || 0;
    const mode = m.userData.mode;
    let v;
    if (mode === 'blink') {
      const step = Math.floor(time * 3.0 + i * 0.5) % 4;
      v = step === 0 ? 1.5 : 0.55 + 0.1 * Math.sin(time * 9 + i);
    } else if (mode === 'level') {
      const lvl = (time * (1.2 + surge * 2)) % 6;
      v = i < lvl ? 1.35 : 0.35;
    } else {
      const pos = (time * (2.4 + surge * 4)) % 5;
      const d = Math.abs(pos - i);
      v = 0.45 + 1.2 * Math.max(0, 1 - d);
    }
    m.emissiveIntensity = m.userData.wdBase * v + surge * 0.5;
  }
  for (const m of A.bar) {
    const i = m.userData.idx || 0,
      n = m.userData.n || 5;
    const fill = rp >= 0 ? rp * (n + 1) : (time * (1.0 + surge * 1.5)) % (n + 1.5);
    const v = i + 0.5 < fill ? 1.4 : 0.3;
    m.emissiveIntensity +=
      (m.userData.wdBase * v + surge * 0.4 - m.emissiveIntensity) * Math.min(1, dt * 14);
  }
}
function setWd(m, v) {
  if (m.userData.isBasic)
    m.color
      .copy(m.userData.wdCol || (m.userData.wdCol = m.color.clone()))
      .multiplyScalar(v / m.userData.wdBase);
  else m.emissiveIntensity = v;
}
