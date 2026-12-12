// ================= WEAPONS: detailed procedural viewmodels (beveled extrusions, lathes, merged per material) =================
function makeEnv() {
  // dark "studio" environment: a few soft boxes so metals read as dark metal with crisp highlights
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(); s.background = new THREE.Color(0x0c0e11);
  const mk = (w, h, x, y, z, c, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  mk(7, 2.2, 0, 6, 1, 0xfff4fa, 6); mk(1.4, 5, -6, 2, 1.5, 0xff4fb8, 4.5); mk(1.2, 4, 6, 1.5, -2.5, 0x3ff0ff, 4.5); mk(9, 2, 0, -4, 0, 0x2a1a40, 1.4); mk(6, 3, 0, 1, -7, 0x6a4aa8, 1.4); mk(4, 4, 0, 1, 6, 0x5a3a70, 1.0);
  const t = pm.fromScene(s, 0.03).texture; pm.dispose(); return t;
}
wScene.environment = makeEnv();
function roughTex(mid, amt) {
  const [c, g] = mkc(256, 256); g.fillStyle = `rgb(${mid},${mid},${mid})`; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { const v = Math.random() < .55 ? 255 : 60; g.strokeStyle = `rgba(${v},${v},${v},${rand(.05, amt)})`; g.lineWidth = rand(.4, 1.8); const x = rand(0, 256), y = rand(0, 256); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-80, 80), y + rand(-5, 5)); g.stroke(); }
  noiseFill(g, 256, 256, 20); return T(c, false);
}
function bumpStipple() { const [c, g] = mkc(128, 128); g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { const v = Math.random() < .5 ? 255 : 20; g.fillStyle = `rgba(${v},${v},${v},.8)`; g.beginPath(); g.arc(rand(0, 128), rand(0, 128), rand(.8, 1.7), 0, 6.3); g.fill(); } return T(c, false); }
const sc1 = scratchTex('#a2a6aa', .4), sc2 = scratchTex('#868a90', .33), sc3 = scratchTex('#5c6058', .3), rg1 = roughTex(150, .5), rg2 = roughTex(170, .4);
const polyTex = (() => { const [c, g] = mkc(128, 128); g.fillStyle = '#47494d'; g.fillRect(0, 0, 128, 128); noiseFill(g, 128, 128, 22); return T(c); })();
const WM = {
  steel: std({ color: 0xffffff, metalness: 0.92, roughness: 0.55, map: sc1, roughnessMap: rg1, envMapIntensity: 2.0 }),
  gun: std({ color: 0xffffff, metalness: 0.9, roughness: 0.62, map: sc2, roughnessMap: rg1, envMapIntensity: 2.0 }),
  park: std({ color: 0xffffff, metalness: 0.7, roughness: 0.7, map: sc3, roughnessMap: rg2, envMapIntensity: 1.5 }),
  black: std({ color: 0xc8c8c8, metalness: 0.5, roughness: 0.72, map: sc2, roughnessMap: rg2, envMapIntensity: 1.4 }),
  poly: std({ color: 0x5e6064, metalness: 0.05, roughness: 0.82, map: polyTex, bumpMap: bumpStipple(), bumpScale: 0.6, envMapIntensity: 1.0 }),
  rubber: std({ color: 0x151516, roughness: 0.95, envMapIntensity: 0.3 }),
  akwood: std({ map: woodTex('#9a4c1c', '70,25,8'), roughness: 0.5, envMapIntensity: 0.9 }), akwoodC: std({ map: woodTex('#9a4c1c', '70,25,8', true), roughness: 0.5, envMapIntensity: 0.9 }),
  walnut: std({ map: woodTex('#7a4824', '40,18,6'), roughness: 0.48, envMapIntensity: 0.9 }), walnutC: std({ map: woodTex('#7a4824', '40,18,6', true), roughness: 0.48, envMapIntensity: 0.9 }),
  glove: std({ color: 0x0b0b0e, roughness: 0.42, metalness: 0.08 }), gloveKnuckle: std({ color: 0x16161b, roughness: 0.55, metalness: 0.05 }), gloveSeam: std({ color: 0x050506, roughness: 0.6 }), gloveStrap: std({ color: 0x1b1b21, roughness: 0.5 }), gloveSnap: std({ color: 0x8a8f99, roughness: 0.25, metalness: 0.9 }), sleeve: std({ color: 0x1e2434, roughness: 0.6, envMapIntensity: 0.8 }),
  lens: std({ color: 0x0c1a22, metalness: 0.9, roughness: 0.05, envMapIntensity: 1.6 }), brass: std({ color: 0xb28f40, metalness: 0.9, roughness: 0.34 }), shellRed: std({ color: 0x7a2a20, roughness: 0.6 })
};
// ---------- NEON EDITION: sleek sci-fi energy weapons: dark matte bodies, glowing coils / emitters / energy cells ----------
const matte = (c, r = 0.5, m = 0.5) => std({ color: c, roughness: r, metalness: m, envMapIntensity: 0.9 });
const satin = c => std({ color: c, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.5 });
const glowM = (c, k = 2.6) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false }); m.userData.glow = true; return m; };
const PAL = {
  rifle: { c: '#35e6ff', body: 0x1d2330, body2: 0x141824, acc: 0x252f44, dark: 0x0b0d14, trim: 0x8f9bb8, glow: 0x35e6ff, glow2: 0xc8fbff },
  ak: { c: '#9dff3a', body: 0x1e2620, body2: 0x141a16, acc: 0x27342a, dark: 0x0b0e0b, trim: 0x93a190, glow: 0x9dff3a, glow2: 0xefffc0 },
  shotgun: { c: '#ff7a1f', body: 0x262020, body2: 0x181414, acc: 0x382a24, dark: 0x0e0b0b, trim: 0xa39690, glow: 0xff7a1f, glow2: 0xffd9a8 },
  pistol: { c: '#ff3fb4', body: 0x221b2a, body2: 0x16111c, acc: 0x33263f, dark: 0x0d0a12, trim: 0x9d90b0, glow: 0xff3fb4, glow2: 0xffc4ea },
  sniper: { c: '#9a6bff', body: 0x1c1b2e, body2: 0x121120, acc: 0x2a2848, dark: 0x0a0914, trim: 0x9490c0, glow: 0x9a6bff, glow2: 0xe6dcff },
  gl: { c: '#ffd23a', body: 0x262318, body2: 0x181610, acc: 0x363020, dark: 0x0e0d08, trim: 0xa39e84, glow: 0xffd23a, glow2: 0xfff4c0 }
};
function neonSet(p) {
  const s = { park: matte(p.body, .42, .6), gun: matte(p.body2, .48, .55), poly: matte(p.acc, .5, .4), black: matte(p.dark, .55, .3), steel: satin(p.trim), rubber: glowM(p.glow), brass: glowM(p.glow2, 2.2), lens: glowM(p.glow2, 1.6), shellRed: matte(p.acc, .5, .4), mag: glowM(p.glow, 1.35) };
  s.akwood = s.akwoodC = s.walnut = s.walnutC = matte(p.acc, .5, .45); s.glow = s.rubber; s.glow2 = s.brass; return s;
}
const NM = {}; for (const k in PAL) NM[k] = neonSet(PAL[k]);
// ---------- geometry toolkit ----------
function weld(geo, deg) {
  const cosT = Math.cos((deg == null ? 50 : deg) * Math.PI / 180), p = geo.attributes.position.array, n = p.length / 9, fn = new Float32Array(n * 3), un = new Float32Array(n * 3), map = new Map(), keys = new Array(n * 3);
  for (let t = 0; t < n; t++) {
    const i = t * 9, ax = p[i], ay = p[i + 1], az = p[i + 2], ux = p[i + 3] - ax, uy = p[i + 4] - ay, uz = p[i + 5] - az, vx = p[i + 6] - ax, vy = p[i + 7] - ay, vz = p[i + 8] - az;
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz2 = ux * vy - uy * vx, l = Math.hypot(cx, cy, cz2) || 1;
    fn[t * 3] = cx; fn[t * 3 + 1] = cy; fn[t * 3 + 2] = cz2; un[t * 3] = cx / l; un[t * 3 + 1] = cy / l; un[t * 3 + 2] = cz2 / l;
    for (let k = 0; k < 3; k++) { const j = i + k * 3, key = Math.round(p[j] * 2e4) + ',' + Math.round(p[j + 1] * 2e4) + ',' + Math.round(p[j + 2] * 2e4); keys[t * 3 + k] = key; let a = map.get(key); if (!a) map.set(key, a = []); a.push(t); }
  }
  const nr = new Float32Array(p.length);
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    let sx = 0, sy = 0, sz = 0; const a = map.get(keys[t * 3 + k]);
    for (let q = 0; q < a.length; q++) { const u = a[q]; if (un[u * 3] * un[t * 3] + un[u * 3 + 1] * un[t * 3 + 1] + un[u * 3 + 2] * un[t * 3 + 2] > cosT) { sx += fn[u * 3]; sy += fn[u * 3 + 1]; sz += fn[u * 3 + 2]; } }
    const l = Math.hypot(sx, sy, sz) || 1, o = t * 9 + k * 3; nr[o] = sx / l; nr[o + 1] = sy / l; nr[o + 2] = sz / l;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); return geo;
}
function boxUV(geo, ku, kv) {
  const p = geo.attributes.position.array, uv = new Float32Array(p.length / 3 * 2);
  for (let t = 0; t < p.length / 9; t++) {
    const i = t * 9, ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
    const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx);
    for (let k = 0; k < 3; k++) { const x = p[i + k * 3], y = p[i + k * 3 + 1], z = p[i + k * 3 + 2]; let u, v; if (nx >= ny && nx >= nz) { u = -z; v = y; } else if (ny >= nz) { u = -z; v = x; } else { u = x; v = y; } uv[(t * 3 + k) * 2] = u * ku; uv[(t * 3 + k) * 2 + 1] = v * kv; }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}
function finish(geo, o, box) { if (geo.index) geo = geo.toNonIndexed(); weld(geo, o.sm); if (box) boxUV(geo, o.ku || 3.2, o.kv || 9); return geo; }
function roundPath(pts, r, flip, tgt) {
  const n = pts.length, P = pts.map(q => new THREE.Vector2(flip ? -q[0] : q[0], q[1]));
  for (let i = 0; i < n; i++) {
    const p = P[i], a = P[(i + n - 1) % n], b = P[(i + 1) % n], ra = pts[i][2] != null ? pts[i][2] : r, da = a.clone().sub(p), db = b.clone().sub(p), la = da.length(), lb = db.length(), d = Math.min(ra, la * .45, lb * .45);
    if (d < 1e-5) { if (i === 0) tgt.moveTo(p.x, p.y); else tgt.lineTo(p.x, p.y); continue; }
    const s = p.clone().add(da.multiplyScalar(d / la)), e = p.clone().add(db.multiplyScalar(d / lb));
    if (i === 0) tgt.moveTo(s.x, s.y); else tgt.lineTo(s.x, s.y); tgt.quadraticCurveTo(p.x, p.y, e.x, e.y);
  }
  tgt.closePath(); return tgt;
}
// side-profile extrusion: pts are [z,y(,cornerRadius)] in gun space (forward = -z), extruded across x (width w)
function E(pts, w, o = {}) { return EH(pts, null, w, o); }
function EH(pts, holes, w, o = {}) {
  const b = o.b != null ? o.b : .0018, r = o.r != null ? o.r : .004, sh = roundPath(pts, r, true, new THREE.Shape());
  if (holes && typeof holes[0][0] === 'number') holes = [holes];
  if (holes) for (const h of holes) sh.holes.push(roundPath(h, o.hr != null ? o.hr : .002, true, new THREE.Path()));
  const d = Math.max(w - 2 * b, .0006), geo = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: o.bs || 2, curveSegments: o.cs || 4 });
  geo.translate(0, 0, -d / 2); geo.rotateY(Math.PI / 2); return finish(geo, o, true);
}
// cross-section extrusion: pts are [x,y] extruded along z for len
function X(pts, len, o = {}) {
  const b = o.b != null ? o.b : .0015, r = o.r != null ? o.r : .004, sh = roundPath(pts, r, false, new THREE.Shape()), d = Math.max(len - 2 * b, .0006);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: o.cs || 5 });
  geo.translate(0, 0, -d / 2); return finish(geo, o, true);
}
// lathe about the gun axis: prof = [[radius, z], ...]
function L(prof, seg = 20, o = {}) {
  let pts = prof.map(q => new THREE.Vector2(q[0], -q[1])); if (pts[0].y > pts[pts.length - 1].y) pts = pts.reverse();
  const geo = new THREE.LatheGeometry(pts, seg, o.ps || 0, o.pl || Math.PI * 2); geo.rotateX(-Math.PI / 2); return finish(geo, o, false);
}
const CY = (r, z0, z1, seg = 18, o = {}) => L([[0, z0], [r, z0], [r, z1], [0, z1]], seg, Object.assign({ sm: 40 }, o));
const CX = (r, x0, x1, seg = 14) => { const g = CY(r, x0, x1, seg); g.rotateY(Math.PI / 2); return g; };
const RB = (w, h, d, r, o = {}) => E([[d / 2, h / 2], [-d / 2, h / 2], [-d / 2, -h / 2], [d / 2, -h / 2]], w, Object.assign({ r: r, b: Math.min(r * .5, .0012), cs: 3 }, o));
const SPH = (r, seg = 10) => finish(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), { sm: 70 }, false);
const TOR = (r, t, a = 16) => finish(new THREE.TorusGeometry(r, t, 7, a), { sm: 70 }, false);
function mergeGeos(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  for (const g of list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return m;
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3();
// geometry builder bound to a group: collects parts per material and flushes merged meshes
function GB(target) {
  const buckets = new Map();
  return {
    a(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sc) {
      const g = geo.clone(); _e.set(rx, ry, rz, 'XYZ'); _q.setFromEuler(_e); if (sc == null) _s.set(1, 1, 1); else if (typeof sc === 'number') _s.set(sc, sc, sc); else _s.set(sc[0], sc[1], sc[2]);
      _m4.compose(_p.set(x, y, z), _q, _s); g.applyMatrix4(_m4); let l = buckets.get(mat); if (!l) buckets.set(mat, l = []); l.push(g); return this;
    },
    done() { for (const [mat, l] of buckets) { const m = new THREE.Mesh(mergeGeos(l), mat); m.frustumCulled = false; target.add(m); } buckets.clear(); }
  };
}
const meshAt = (g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
// v17l: sculpted smooth leather glove. Palm + cuff + sleeve are ONE continuous lofted surface; fingers/thumb are tapered tubes with hemispherical tips;
// all vertices are shared/welded with smooth normals (flatShading off); procedural leather grain / bump / roughness / stitch maps.
const GLOVES = [], GL_TAU = Math.PI * 2;
const glRnd = (() => { let s = 0x1d2c3b4a; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })();   // private PRNG: leaves the game's RNG stream untouched
function glBlob(g, W, H, x, y, r, rgb, a) { for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { const cx = x + ox, cy = y + oy; if (cx + r < 0 || cx - r > W || cy + r < 0 || cy - r > H) continue; const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2); } }
function glTexSet(W, H, o) {
  const [bc, bg] = mkc(W, H), [rc, rg] = mkc(W, H), [cc, cg] = o.color ? mkc(W, H) : [null, null];
  bg.fillStyle = '#7a7a7a'; bg.fillRect(0, 0, W, H); rg.fillStyle = 'rgb(' + o.rough + ',' + o.rough + ',' + o.rough + ')'; rg.fillRect(0, 0, W, H); if (cg) { cg.fillStyle = o.color; cg.fillRect(0, 0, W, H); }
  const n = Math.round(W * H / 24);
  for (let i = 0; i < n; i++) { const x = glRnd() * W, y = glRnd() * H, r = 1.3 + glRnd() * 2.1, a = .14 + glRnd() * .22; glBlob(bg, W, H, x, y, r, '255,255,255', a); glBlob(rg, W, H, x, y, r, '24,24,24', a * .8); if (cg) glBlob(cg, W, H, x, y, r * 1.1, '74,76,92', a * .45); }
  bg.strokeStyle = 'rgba(0,0,0,.15)'; bg.lineWidth = .8; for (let i = 0; i < n / 14; i++) { const x = 8 + glRnd() * (W - 16), y = 8 + glRnd() * (H - 16), a = glRnd() * 6.28, l = 3 + glRnd() * 6; bg.beginPath(); bg.moveTo(x, y); bg.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); bg.stroke(); }
  if (o.extra) o.extra(bg, rg, cg);
  return { bump: T(bc, false), rough: T(rc, false), color: cc ? T(cc, true) : null };
}
const GL_LEATHER = glTexSet(256, 256, { rough: 146, extra: bg => { bg.fillStyle = 'rgba(0,0,0,.55)'; bg.fillRect(0, 0, 2, 256); bg.fillRect(254, 0, 2, 256); bg.fillStyle = 'rgba(255,255,255,.7)'; for (let y = 2; y < 256; y += 12) { bg.fillRect(5, y, 2, 7); bg.fillRect(249, y, 2, 7); } } });
const GL_CUFFT = glTexSet(512, 128, { rough: 150, color: '#101015', extra: (bg, rg, cg) => { for (const y of [16, 108]) { bg.fillStyle = 'rgba(0,0,0,.55)'; bg.fillRect(0, y + 5, 512, 1.6); for (let x = 0; x < 512; x += 8) { bg.fillStyle = 'rgba(255,255,255,.85)'; bg.fillRect(x, y, 5, 2.4); cg.fillStyle = 'rgba(128,134,158,.9)'; cg.fillRect(x, y, 5, 2.4); } } } });
const GL_WEAVE = glTexSet(128, 128, { rough: 205, extra: bg => { for (let y = 0; y < 128; y += 4) for (let x = 0; x < 128; x += 4) { bg.fillStyle = ((x + y) / 4) % 2 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.2)'; bg.fillRect(x, y, 3, 3); } } });
const glPhys = o => new THREE.MeshPhysicalMaterial(Object.assign({ flatShading: false, side: THREE.FrontSide }, o));
WM.glove = glPhys({ color: 0x0b0b0e, roughness: .95, roughnessMap: GL_LEATHER.rough, bumpMap: GL_LEATHER.bump, bumpScale: 1.3, metalness: .06, sheen: 1, sheenColor: new THREE.Color(0x4a5068), sheenRoughness: .42, clearcoat: .2, clearcoatRoughness: .5, envMapIntensity: 1.8 });
WM.gloveCuff = glPhys({ color: 0xffffff, map: GL_CUFFT.color, roughness: .95, roughnessMap: GL_CUFFT.rough, bumpMap: GL_CUFFT.bump, bumpScale: 1.5, metalness: .05, sheen: 1, sheenColor: new THREE.Color(0x4a5068), sheenRoughness: .45, clearcoat: .15, clearcoatRoughness: .55, envMapIntensity: 1.7 });
WM.gloveStrap = glPhys({ color: 0x24252d, roughness: .85, roughnessMap: GL_LEATHER.rough, bumpMap: GL_LEATHER.bump, bumpScale: 1.1, metalness: .05, sheen: 1, sheenColor: new THREE.Color(0x5a6078), sheenRoughness: .4, envMapIntensity: 1.6 });
WM.gloveSnap = glPhys({ color: 0x9a9fab, roughness: .28, metalness: .9, envMapIntensity: 1.6 });
WM.sleeve = glPhys({ color: 0x1e2434, roughness: .95, roughnessMap: GL_WEAVE.rough, bumpMap: GL_WEAVE.bump, bumpScale: .9, metalness: 0, sheen: .6, sheenColor: new THREE.Color(0x3a4666), sheenRoughness: .6, envMapIntensity: .9 });
WM.gloveKnuckle = WM.gloveSeam = WM.glove;
// cardinal Hermite interpolation through [d, a, b, ...] knots (non-uniform spacing)
function glCR(k, d) {
  const n = k.length; if (d <= k[0][0]) return k[0].slice(1); if (d >= k[n - 1][0]) return k[n - 1].slice(1);
  let i = 0; while (i < n - 2 && d > k[i + 1][0]) i++;
  const p0 = k[Math.max(0, i - 1)], p1 = k[i], p2 = k[i + 1], p3 = k[Math.min(n - 1, i + 2)], h = p2[0] - p1[0], t = (d - p1[0]) / h, t2 = t * t, t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
  return p1.slice(1).map((_, j) => { const b = p1[j + 1], c = p2[j + 1], m1 = (c - p0[j + 1]) / (p2[0] - p0[0]) * h, m2 = (p3[j + 1] - b) / (p3[0] - p1[0]) * h; return h00 * b + h10 * m1 + h01 * c + h11 * m2; });
}
function glFrame(cu, L, ref, d) { const u = Math.min(1, Math.max(0, d / L)), P = cu.getPointAt(u), T = cu.getTangentAt(u).normalize(), N = ref.clone().addScaledVector(T, -ref.dot(T)).normalize(); return { P, T, N, B: new V3().crossVectors(T, N) }; }
// loft: swept (super)elliptical cross-sections along a smooth curve; welded rings, optional hemispherical end caps with a single shared pole vertex
function glLoft(o) {
  const cu = o.curve, L = cu.getLength(), nr = o.nr || 24, ex = 2 / (o.exp || 2), nc = o.nc || 8, pos = [], uv = [], tris = [], rings = [], vL = o.vLen || .066;
  const ring = (d, F, rx, ry, k, ax) => {
    const base = pos.length / 3, C = F.P.clone().addScaledVector(F.T, ax);
    for (let j = 0; j <= nr; j++) {
      const th = j / nr * GL_TAU, c = Math.cos(th), s = Math.sin(th), x = Math.sign(c) * Math.pow(Math.abs(c), ex), y = Math.sign(s) * Math.pow(Math.abs(s), ex);
      const v = C.clone().addScaledVector(F.N, x * rx * k).addScaledVector(F.B, y * ry * k);
      if (o.disp) { const f = o.disp(d, c, s, v); if (f !== 1) v.sub(C).multiplyScalar(f).add(C); }
      pos.push(v.x, v.y, v.z); uv.push(j / nr + (o.seam || 0), (d - (o.v0 || 0)) / vL);
    }
    rings.push({ base, d, C }); return base;
  };
  const ds = o.ds, F0 = glFrame(cu, L, o.ref, ds[0]), F1 = glFrame(cu, L, o.ref, ds[ds.length - 1]), pr0 = o.prof(ds[0]), pr1 = o.prof(ds[ds.length - 1]);
  let tip0 = -1, tip1 = -1;
  if (o.cap0 > 0) { tip0 = pos.length / 3; const t = F0.P.clone().addScaledVector(F0.T, -o.cap0); pos.push(t.x, t.y, t.z); uv.push(.5, (ds[0] - o.cap0) / vL); for (let k = 1; k < nc; k++) { const ph = k / nc * Math.PI / 2; ring(ds[0], F0, pr0[0], pr0[1], Math.sin(ph), -o.cap0 * Math.cos(ph)); } }
  const b0 = rings.length; for (const d of ds) { const pr = o.prof(d); ring(d, glFrame(cu, L, o.ref, d), pr[0], pr[1], 1, 0); }
  if (o.cap1 > 0) { for (let k = nc - 1; k >= 1; k--) { const ph = k / nc * Math.PI / 2; ring(ds[ds.length - 1], F1, pr1[0], pr1[1], Math.sin(ph), o.cap1 * Math.cos(ph)); } tip1 = pos.length / 3; const t = F1.P.clone().addScaledVector(F1.T, o.cap1); pos.push(t.x, t.y, t.z); uv.push(.5, (ds[ds.length - 1] + o.cap1) / vL); }
  for (let i = 0; i < rings.length - 1; i++) { const a = rings[i].base, c = rings[i + 1].base, dm = (rings[i].d + rings[i + 1].d) / 2;
    for (let j = 0; j < nr; j++) { tris.push([a + j, c + j, a + j + 1, dm], [a + j + 1, c + j, c + j + 1, dm]); } }
  if (tip0 >= 0) for (let j = 0; j < nr; j++) tris.push([tip0, rings[0].base + j, rings[0].base + j + 1, -1e9]);
  if (tip1 >= 0) { const a = rings[rings.length - 1].base; for (let j = 0; j < nr; j++) tris.push([a + j, tip1, a + j + 1, 1e9]); }
  const geo = new THREE.BufferGeometry(), idx = [], gr = o.groups || [[1e12, 0]]; let lo = -2e9;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  for (const [hi, mi] of gr) { const st = idx.length; for (const t of tris) if (t[3] > lo && t[3] <= hi) idx.push(t[0], t[1], t[2]); if (idx.length > st) geo.addGroup(st, idx.length - st, mi); lo = hi; }
  geo.setIndex(pos.length / 3 > 65000 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); geo.computeVertexNormals();
  const mid = rings[b0 + (rings.length - b0 >> 1)], nA = geo.attributes.normal, pA = geo.attributes.position, q = mid.base;
  const dot = nA.getX(q) * (pA.getX(q) - mid.C.x) + nA.getY(q) * (pA.getY(q) - mid.C.y) + nA.getZ(q) * (pA.getZ(q) - mid.C.z);
  if (dot < 0) { const ia = geo.index.array; for (let i = 0; i < ia.length; i += 3) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; } geo.computeVertexNormals(); }
  for (const r of rings) { const a = r.base, b = r.base + nr; let x = nA.getX(a) + nA.getX(b), y = nA.getY(a) + nA.getY(b), z = nA.getZ(a) + nA.getZ(b); const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; nA.setXYZ(a, x, y, z); nA.setXYZ(b, x, y, z); }
  nA.needsUpdate = true; geo.computeBoundingSphere(); return geo;
}
const glMesh = (h, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; h.add(m); return m; };
function glFinger(h, pts, r0, ref, o = {}) {
  const cu = new THREE.CatmullRomCurve3(pts.map(p => new V3(...p)), false, 'centripetal'); cu.arcLengthDivisions = 300; const L = cu.getLength(), n = Math.max(24, Math.round(L / .0013)), ds = [];
  for (let i = 0; i <= n; i++) ds.push(L * i / n);
  const taper = o.taper == null ? .27 : o.taper, bump = (s, c) => Math.exp(-(((s - c) / .05) ** 2));
  const prof = d => { const s = d / L, r = r0 * (1 - taper * s) * (1 + .045 * (bump(s, .36) + bump(s, .68))) * (o.base ? 1 + o.base * Math.exp(-((s / .3) ** 2)) : 1); return [r, r * .96]; };
  return glMesh(h, glLoft({ curve: cu, ref, ds, prof, nr: 22, cap0: r0 * .6, cap1: prof(L)[0] * .95, seam: -.25 }), WM.glove);
}
// palm -> cuff -> sleeve profile along the arm: [arc length from the knuckle line, half-thickness, half-width]
const GL_PROF = [[0, .013, .046], [.012, .0165, .045], [.035, .0175, .041], [.06, .0165, .034], [.082, .0152, .0285], [.094, .0215, .0305], [.125, .0285, .0315], [.146, .0325, .0335], [.1535, .0345, .0345], [.157, .0325, .0325], [.161, .0305, .0305], [.2, .0315, .0315], [.4, .0385, .0385], [.75, .047, .047]];
function glArm(h, palmPts, El, ref, disp, bl = .4) {
  const V = a => new V3(...a), W = V(palmPts[palmPts.length - 1]), P1 = V(palmPts[palmPts.length - 2]), dirA = El.clone().sub(W).normalize(), dirP = W.clone().sub(P1).normalize();
  const Q1 = W.clone().addScaledVector(dirP.clone().multiplyScalar(1 - bl).addScaledVector(dirA, bl).normalize(), .07), Q2 = Q1.clone().addScaledVector(dirA.clone().multiplyScalar(.8).addScaledVector(dirP, .2).normalize(), .15);
  const cu = new THREE.CatmullRomCurve3([...palmPts.map(V), Q1, Q2, El], false, 'centripetal'); cu.arcLengthDivisions = 700; const L = cu.getLength(), ds = [];
  for (let d = 0; d < L; d += d < .14 ? .003 : d < .165 ? .0015 : .02) ds.push(d); ds.push(L);
  const prof = d => glCR(GL_PROF, d);
  glMesh(h, glLoft({ curve: cu, ref, ds, prof, nr: 40, exp: 2.3, cap0: .012, cap1: .02, seam: -.25, v0: .094, vLen: .066, disp, groups: [[.0925, 0], [.1585, 1], [1e9, 2]] }), [WM.glove, WM.gloveCuff, WM.sleeve]);
  // leather wrist strap: a rounded welt band that grows out of the cuff surface
  const sd = []; for (let d = .1125; d <= .1295; d += .001) sd.push(d); sd.push(.1295);
  const sp = d => { const [rx, ry] = glCR(GL_PROF, d), t = (d - .121) / .0085, off = .0018 * Math.sqrt(Math.max(0, 1 - t * t)); return [rx + off, ry + off]; };
  glMesh(h, glLoft({ curve: cu, ref, ds: sd, prof: sp, nr: 40, v0: .094, vLen: .066 }), WM.gloveStrap);
  // press stud on the upper face of the strap
  const F = glFrame(cu, L, ref, .121), [rx, ry] = sp(.121); let a = F.N.y, b = F.B.y; const l = Math.hypot(a, b) || 1; a /= l; b /= l;
  const dir = F.N.clone().multiplyScalar(a).addScaledVector(F.B, b).normalize(), sn = F.P.clone().addScaledVector(F.N, a * rx).addScaledVector(F.B, b * ry);
  const snap = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, GL_TAU, 0, Math.PI / 2), WM.gloveSnap); snap.scale.set(.0052, .0021, .0052); snap.position.copy(sn).addScaledVector(dir, .0004); snap.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir); snap.frustumCulled = false; h.add(snap);
}
// right hand wrapped round a pistol grip. G = measured grip box in the hand frame {zf: front face z, zb: back face z, yb: grip bottom y}; mir/side/nf/lift/El allow a mirrored support hand
function rightHand(g, x, y, z, rx = 0, G = { zf: -.023, zb: .022, yb: -.0365 }) {
  const mir = !!G.mir, h = new THREE.Group(); h.position.set(x, y, z); h.rotation.x = rx; g.add(h); h.userData.glove = true; h.userData.side = G.side || 'R'; GLOVES.push(h); h.updateMatrix();
  const X = new V3(mir ? -1 : 1, 0, 0), Y = new V3(0, 1, 0), El = new V3(...(G.El || [.14, -.3, .55])).applyMatrix4(h.matrix.clone().invert());
  const sF = G.zf + .023, sB = G.zb - .022, dy = G.yb + .0485 + (G.lift || 0), cl = (v, a, b) => Math.min(b, Math.max(a, v));
  const wz = z => z + sF + (sB - sF) * cl((z + .023) / .045, 0, 1), wx = x => (x + .0035 * cl(x / .012, -1, 1)) * (mir ? -1 : 1), wp = q => [wx(q[0]), q[1] + dy, wz(q[2])];
  glArm(h, [[.0225, -.002, 0], [.0225, -.001, .045], [.0225, 0, .09]].map(wp), El, X, (d, c, s, p) => d > .04 ? 1 : 1 + .1 * Math.exp(-(((d - .006) / .014) ** 2)) * Math.max(0, c) ** 2 * (.5 + .5 * Math.cos(GL_TAU * (p.y - dy - .03) / .022)));
  const nf = G.nf || 4;
  for (let i = 4 - nf; i < 4; i++) { const yy = .03 - i * .022, r = i === 3 ? .0095 : .0112, L = i === 3 ? .8 : 1;
    glFinger(h, [[.022, yy, .016], [.024, yy, .004], [.022, yy, -.026 * L], [-.008 * L, yy, -.034], [-.026 * L, yy, -.02]].map(wp), r, Y); }
  glFinger(h, [[.016, .03, .07], [-.004, .042, .052], [-.022, .042, .03], [-.032, .04, .004], [-.03, .036, -.022]].map(wp), .0155, Y, { taper: .3 });
  return h;
}
// left hand cradling a round / oval fore-end from below: palm flush under it, fingers sweep up its right side, thumb up its left side. C = {yb: underside y, hw: half width} in the hand frame
function leftHand(g, x, y, z, ry = 0, C = { yb: .027, hw: .03 }) {
  const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = ry; g.add(h); h.userData.glove = true; h.userData.side = 'L'; GLOVES.push(h); h.updateMatrix();
  const Y = new V3(0, 1, 0), Zr = new V3(0, 0, 1), El = new V3(-.15, -.32, .55).applyMatrix4(h.matrix.clone().invert());
  const hw = C.hw, cy = C.yb + hw, yp = C.yb - .0135, D = Math.PI / 180, pt = (rho, deg, zz) => [rho * Math.cos(deg * D), cy + rho * Math.sin(deg * D), zz];
  glArm(h, [[.012, yp, .003], [-.022, yp - .003, .01], [-.05, yp - .012, .032]], El, Y, (d, c, s, p) => d > .04 ? 1 : 1 + .1 * Math.exp(-(((d - .006) / .014) ** 2)) * Math.max(0, -c) ** 2 * (.5 + .5 * Math.cos(GL_TAU * (p.z + .03) / .022)), .85);
  for (let i = 0; i < 4; i++) { const zz = -.03 + i * .022, r = i === 3 ? .0095 : .011, rho = hw + r * .9;
    glFinger(h, [-105, -80, -48, -14, 22].map(a => pt(rho, a, zz)), r, Zr); }
  // v17m: support thumb. Base (thenar) is rooted inside the left edge of the palm, then the thumb runs forward (-z) along the upper-left contour of the fore-end,
  // hugging it and curving slightly inward toward the top near the tip. Shorter and thicker than a finger.
  const rT = .0152, rt = hw + rT * .86, tl = C.tl == null ? 1 : C.tl;
  glFinger(h, [[-.0, yp - .004, .034], [-.03, yp + .003, .026], [-.041, yp + .011, .012], [rt * Math.cos(-172 * D), cy + rt * Math.sin(-172 * D) + .004, -.01], [rt * Math.cos(-168 * D), cy + rt * Math.sin(-168 * D) + .006, -.032 * tl - .002], [rt * Math.cos(-154 * D) + .004, cy + rt * Math.sin(-154 * D) + .011, -.052 * tl - .004]], rT, Y, { taper: .22, base: .3 });
  glFinger(h, [[-.004, yp - .002, .03], [-.026, yp + .004, .012], [rt * Math.cos(-172 * D), cy + rt * Math.sin(-172 * D), -.006], [rt * Math.cos(-170 * D), cy + rt * Math.sin(-170 * D) + .003, -.03 * tl - .004], [rt * Math.cos(-156 * D) + .004, cy + rt * Math.sin(-156 * D) + .006, -.052 * tl - .004]], rT, Y, { taper: .22, base: .34 });
  return h;
}
// ---------- shared firearm parts ----------
// curved magazine along a centre line: len down, curve = forward bend at the bottom, wz thickness (z), wx width (x)
function curvedMag(len, curve, wz, wx, up = .02, o = {}) {
  const N = 10, zc = t => -curve * t * t, yc = t => -len * t, f = [], b = [];
  f.push([zc(0) - wz / 2 * .92, up]); b.push([zc(0) + wz / 2 * .92, up]);
  for (let i = 0; i <= N; i++) { const t = i / N, k = 1 + (o.flare || 0) * t; f.push([zc(t) - wz / 2 * k, yc(t)]); b.push([zc(t) + wz / 2 * k, yc(t)]); }
  return E(f.concat(b.reverse()), wx, { r: o.r || .0035, b: .0016 });
}
function magRibs(B, mat, len, curve, wz, wx, n, w2) {
  for (let k = 1; k <= n; k++) { const t = (k - .4) / (n + .3), zc = -curve * t * t, ang = Math.atan(2 * curve * t / len); B.a(RB(wx + .0016, .0032, wz + .0016, .0012), mat, 0, -len * t, zc, ang); }
}
function tguard(B, mat, zr, zf, yt, h, w) {
  const yb = yt - h; B.a(EH([[zr, yt + .004], [zr, yb + .014], [zr - .012, yb], [zf + .016, yb], [zf, yb + .012], [zf, yt + .004]], [[zr - .0052, yt - .0005], [zr - .0052, yb + .016], [zr - .0125, yb + .0055], [zf + .0165, yb + .0055], [zf + .0052, yb + .014], [zf + .0052, yt - .0005]], w, { r: .004, hr: .003, b: .0012 }), mat); return B;
}
function trigger(B, mat, z, yt, h = .024) { B.a(E([[z, yt], [z - .007, yt], [z - .0125, yt - h], [z - .006, yt - h]], .0045, { r: .0015, b: .0008 }), mat); return B; }
const pin = (B, mat, y, z, r = .0026, w = .038) => B.a(CX(r, -w / 2, w / 2, 10), mat, 0, y, z);
const screwL = (B, mat, y, z, side) => B.a(CY(.0028, 0, .0012, 8), mat, side * .0205, y, z, 0, side > 0 ? Math.PI / 2 : -Math.PI / 2);
const swivel = (B, mat, x, y, z) => { B.a(TOR(.0055, .0012, 12), mat, x, y, z, 0, Math.PI / 2, 0); B.a(CX(.0018, x - .004, x + .004, 8), mat, x, y + .006, z); };
const V = {};   // built viewmodels
function buildRifle() {
  const g = new THREE.Group(), P = {}, B = GB(g), { steel, gun, park, black, poly, rubber } = NM.rifle;
  // --- receivers
  B.a(E([[.108, .044], [-.215, .044], [-.215, -.006], [.108, -.006]], .034, { r: .0045 }), park);                 // upper
  B.a(E([[.108, -.004], [-.145, -.004], [-.145, -.03], [-.1, -.032], [-.1, -.072], [.006, -.072], [.006, -.042], [.034, -.042], [.034, -.032], [.108, -.032]], .034, { r: .0035 }), park); // lower w/ magwell
  B.a(E([[.108, .05], [.1, .05], [.1, .044], [.108, .044]], .03, { r: .001 }), park);
  B.a(RB(.0032, .02, .075, .0025), black, .0178, .026, -.03);                                                     // ejection port (dark)
  B.a(RB(.0042, .016, .06, .003), park, .0176, .0305, -.03, 0, 0, 0);                                             // dust cover
  B.a(CY(.0075, 0, .016, 12), park, .0165, .034, .056, 0, Math.PI / 2, 0);                                        // forward assist
  B.a(RB(.005, .008, .02, .002), steel, .0175, -.016, -.075);                                                     // mag release
  B.a(RB(.003, .016, .05, .0015), gun, -.0178, -.014, .03);                                                        // selector plate
  B.a(E([[.04, -.012], [.012, -.012], [.014, -.022], [.036, -.02]], .005, { r: .001, b: .0008 }), steel, -.0205, -.015, .03);
  pin(B, steel, .012, .082, .0024, .038); pin(B, steel, -.0125, .07, .0024, .038); screwL(B, steel, .03, .1, 1); screwL(B, steel, .03, .1, -1);
  // --- carry handle with rear aperture + front A-frame sight
  B.a(EH([[.098, .044], [.092, .064], [.082, .073], [-.082, .073], [-.1, .066], [-.108, .044]], [[.046, .05], [.046, .064], [-.066, .064], [-.066, .05]], .02, { r: .005, hr: .003 }), park);
  B.a(RB(.014, .012, .014, .003), park, 0, .066, .078);
  B.a(L([[.0052, .056], [.0098, .056], [.0098, .0445], [.0052, .0445]], 20), black, 0, .082, 0);
  B.a(RB(.007, .012, .014, .002), black, 0, .07, .05);
  B.a(E([[-.472, .011], [-.478, .062], [-.5, .062], [-.506, .011]], .016, { r: .003 }), steel);
  B.a(E([[-.4885, .06], [-.4905, .0845], [-.4925, .0845], [-.4945, .06]], .0032, { r: .0004, b: 0 }), black);
  B.a(CY(.0128, -.468, -.51, 18), steel);
  // --- barrel, ribbed round handguard, flash hider
  B.a(L([[.0112, -.19], [.0112, -.5], [.0098, -.52], [.0098, -.81]], 14), gun);
  const hp = [[0, -.215]]; for (let z = -.215; z >= -.462; z -= .006) { const k = Math.sin((z + .215) * 2 * Math.PI / .03); hp.push([.0305 + .0014 * (k > .2 ? 1 : k < -.2 ? 0 : (k + .2) / .4) * .9, z]); } hp.push([.0275, -.465], [0, -.465]);
  B.a(L(hp, 22), poly);
  B.a(L([[.0385, -.2], [.0385, -.215], [.0325, -.218], [.0325, -.2]], 22), steel);
  B.a(L([[.0355, -.452], [.0355, -.462], [.0275, -.462], [.0275, -.452]], 20), gun);
  B.a(L([[.0105, -.80], [.0152, -.806], [.0155, -.83], [.0155, -.862], [.0128, -.876], [0, -.876]], 20), black);
  for (let k = 0; k < 3; k++) { const a = k * 2.094; B.a(RB(.0025, .009, .024, .001), rubber, Math.sin(a) * .0152, Math.cos(a) * .0152, -.84, 0, 0, -a); }
  // --- buffer tube, stock, grip, guard
  B.a(L([[.0185, .1], [.0185, .31], [.017, .345]], 18), gun, 0, -.002, 0);
  B.a(E([[.15, .022, .012], [.3, .024, .05], [.334, .014, .014], [.344, -.054, .006], [.322, -.062, .012], [.15, -.038, .03]], .04, { r: .006 }), poly);
  B.a(E([[.34, .018], [.352, .012], [.36, -.06], [.344, -.066]], .042, { r: .003 }), rubber);
  B.a(E([[.03, -.03], [.07, -.03], [.108, -.118], [.1, -.141], [.062, -.141], [.03, -.06]], .034, { r: .014, b: .0022 }), poly);
  B.a(E([[.07, -.125], [.1, -.125], [.101, -.14], [.066, -.14]], .036, { r: .003 }), rubber);
  tguard(B, gun, .02, -.058, -.03, .042, .006); trigger(B, black, .004, -.03, .026);
  swivel(B, steel, 0, -.036, .318); B.a(CY(.012, .0, -.01, 14), steel, 0, -.002, .108);
  B.done();
  // --- magazine group (STANAG)
  P.mag = new THREE.Group(); P.mag.position.set(0, -.072, -.052); g.add(P.mag); const MB = GB(P.mag);
  MB.a(curvedMag(.16, .028, .066, .029, .036), NM.rifle.mag); magRibs(MB, steel, .16, .028, .066, .029, 5);
  MB.a(E([[.007, -.16], [-.063, -.16], [-.063, -.168], [.007, -.168]], .031, { r: .002 }), steel); MB.done();
  // --- charging handle
  P.chandle = new THREE.Group(); P.chandle.position.set(0, .048, .112); g.add(P.chandle); const CB = GB(P.chandle);
  CB.a(E([[.0, .0], [.014, .0], [.016, -.006], [.0, -.006]], .01, { r: .002, b: .0008 }), black); CB.a(E([[.014, .0], [.024, .0], [.026, -.004], [.024, .006], [.014, .006]], .026, { r: .002, b: .001 }), black); CB.done();
  rightHand(g, 0, -.13, .105, -.35, { zf: -.045, zb: .005, yb: -.012 }); leftHand(g, 0, -.06, -.34, 0, { yb: .027, hw: .03 });
  const mz = new THREE.Object3D(); mz.position.set(0, 0, -.89); g.add(mz); const ej = new THREE.Object3D(); ej.position.set(.025, .03, -.02); g.add(ej);
  return { g, P, muzzle: mz, eject: ej, sightY: .082, rearZ: .048, flash: .9 };
}
function buildAK() {
  const g = new THREE.Group(), P = {}, B = GB(g), { steel, gun, park, black, poly, rubber, akwood, akwoodC } = NM.ak;
  // stamped receiver: body, dust cover with ribs, trunnion, rear tang
  B.a(E([[.112, .018], [-.262, .018], [-.262, -.03], [.112, -.03]], .04, { r: .004 }), park);
  B.a(X([[-.0205, 0], [-.0205, .004], [-.013, .0165], [.013, .0165], [.0205, .004], [.0205, 0]], .365, { r: .007, b: .001 }), park, 0, .018, -.07);
  for (const sx of [-1, 1]) B.a(RB(.0022, .0045, .3, .001), gun, sx * .0075, .0345, -.07);
  B.a(E([[.115, .022], [.113, -.026], [.17, -.019], [.172, .016]], .028, { r: .004 }), park);
  B.a(E([[-.255, .03], [-.262, .03], [-.268, -.03], [-.255, -.03]], .043, { r: .003 }), steel);                  // front trunnion
  B.a(E([[-.04, -.028], [-.13, -.028], [-.13, -.034], [-.04, -.034]], .043, { r: .002 }), gun);
  for (const [z, y] of [[.08, .008], [.08, -.016], [-.1, .008], [-.1, -.018], [-.2, .008], [-.2, -.018], [-.235, .0]]) { B.a(SPH(.0021, 7), steel, .0207, y, z); B.a(SPH(.0021, 7), steel, -.0207, y, z); }
  B.a(RB(.0035, .016, .08, .003), black, .0207, .004, .02);                                                       // ejection port
  B.a(E([[.05, .012], [-.05, .012], [-.05, .004], [.02, .0]], .003, { r: .0015, b: .0007 }), steel, .0215, 0, 0); // selector lever
  // rear sight (ramp + leaf) and front sight tower
  B.a(E([[-.12, .0165], [-.24, .0165], [-.24, .024], [-.205, .027], [-.12, .027]], .026, { r: .003 }), steel);
  for (const sx of [-1, 1]) B.a(E([[-.135, .027], [-.2, .0525], [-.2, .0655], [-.206, .0655], [-.206, .0525], [-.129, .0265]], .0042, { r: .0008, b: .0005 }), steel, sx * .0048, 0, 0);
  B.a(CY(.013, -.18, -.19, 14), steel, 0, .0555, 0, 0, 0, 0, [.5, .55, 1]);
  B.a(E([[-.615, .0], [-.612, .056], [-.63, .056], [-.635, .0]], .012, { r: .003 }), steel);
  B.a(E([[-.619, .054], [-.62, .068], [-.623, .068], [-.625, .054]], .003, { r: .0003, b: 0 }), black);
  // barrel, gas tube, gas block, slant brake
  B.a(L([[.0108, -.255], [.0108, -.6], [.0098, -.625], [.0098, -.69]], 14), gun, 0, -.002, 0);
  B.a(L([[0, -.3], [.0118, -.3], [.0118, -.5], [0, -.5]], 14), gun, 0, .027, 0);
  B.a(L([[.0155, -.575], [.0155, -.612], [.0128, -.612], [.0128, -.575]], 16), steel, 0, 0, 0);
  B.a(L([[.0148, -.66], [.0148, -.676], [.0112, -.678]], 16), steel, 0, -.002, 0);
  B.a(E([[-.676, .0128], [-.745, .0128], [-.745, .0035], [-.704, -.0135], [-.676, -.0135]], .0265, { r: .002, b: .0012 }), gun, 0, -.002, 0);
  B.a(RB(.0028, .008, .02, .0012), rubber, .0136, .002, -.72); B.a(RB(.0028, .008, .02, .0012), rubber, -.0136, .002, -.72);
  // wood: upper handguard, lower handguard (with finger swell), retainer cap
  B.a(X([[-.0205, 0], [-.0205, .006], [-.014, .0178], [.014, .0178], [.0205, .006], [.0205, 0]], .19, { r: .006, b: .001 }), akwood, 0, .012, -.345);
  B.a(X([[-.0245, -.0185], [-.0275, -.002], [-.0245, .0115], [-.0185, .0165], [.0185, .0165], [.0245, .0115], [.0275, -.002], [.0245, -.0185]], .205, { r: .0065, b: .0012 }), akwood, 0, -.0138, -.362);
  B.a(E([[-.265, -.03], [-.46, -.03], [-.46, -.036], [-.265, -.036]], .046, { r: .002, b: .0008 }), gun);
  B.a(E([[-.452, .026], [-.464, .026], [-.464, -.034], [-.452, -.034]], .044, { r: .003 }), steel);
  B.a(E([[-.262, .03], [-.282, .03], [-.282, -.036], [-.262, -.036]], .046, { r: .003 }), steel);
  // grip, stock (tapered), butt plate, trigger guard, trigger, hammer pin
  B.a(E([[.036, -.026], [.082, -.026], [.108, -.118], [.102, -.138], [.07, -.141], [.04, -.062]], .034, { r: .012, b: .002 }), akwood);
  B.a(E([[.044, -.134], [.103, -.134], [.105, -.145], [.044, -.145]], .033, { r: .003 }), steel);
  tguard(B, gun, .04, -.036, -.03, .036, .006); trigger(B, black, .006, -.03, .024);
  B.a(E([[.168, .022, .02], [.24, .014, .06], [.34, .008, .07], [.42, .004, .01], [.426, .0, .004], [.43, -.098, .004], [.41, -.106, .014], [.34, -.066, .08], [.24, -.046, .06], [.168, -.036, .02]], .036, { r: .007, b: .002 }), akwood);
  B.a(E([[.424, .006], [.436, .004], [.44, -.1], [.43, -.106]], .042, { r: .002, b: .001 }), steel);
  swivel(B, steel, 0, -.052, .415); B.a(SPH(.004, 8), steel, 0, -.04, -.455);
  B.done();
  // banana magazine (stamped, ribbed) -> group so the reload can tilt it
  P.mag = new THREE.Group(); P.mag.position.set(0, -.03, -.065); g.add(P.mag); const MB = GB(P.mag);
  MB.a(curvedMag(.2, .1, .068, .036, .03, { r: .004, flare: .06 }), gun); magRibs(MB, steel, .2, .1, .068, .036, 6);
  MB.a(E([[-.064, -.2], [-.136, -.2], [-.136, -.208], [-.064, -.208]], .038, { r: .002 }), steel); MB.done();
  P.chandle = new THREE.Group(); P.chandle.position.set(.0245, .008, -.02); g.add(P.chandle); const CB = GB(P.chandle);
  CB.a(E([[.018, .0], [.0, .0], [-.004, .014], [.004, .018], [.018, .01]], .005, { r: .002, b: .001 }), steel); CB.a(SPH(.0045, 8), steel, .003, .018, .012); CB.done();
  rightHand(g, 0, -.115, .115, -.3, { zf: -.052, zb: -.008, yb: -.025 }); leftHand(g, 0, -.06, -.37, 0, { yb: .024, hw: .027 });
  const mz = new THREE.Object3D(); mz.position.set(0, 0, -.72); g.add(mz); const ej = new THREE.Object3D(); ej.position.set(.028, .018, -.02); g.add(ej);
  return { g, P, muzzle: mz, eject: ej, sightY: .062, rearZ: -.15, flash: 1.0 };
}
function buildShotgun() {
  const g = new THREE.Group(), P = {}, B = GB(g), { steel, gun, park, black, poly, rubber, walnut, walnutC, brass } = NM.shotgun;
  // receiver, ejection port, loading gate, safety, slide-release
  B.a(E([[.12, .036], [-.1, .036], [-.118, .028], [-.118, -.026], [-.045, -.04], [.02, -.043], [.12, -.032]], .038, { r: .006 }), gun);
  B.a(RB(.0032, .022, .09, .003), black, .0195, .012, -.045); B.a(RB(.0034, .02, .05, .003), steel, -.0195, -.026, -.04);
  B.a(RB(.006, .008, .02, .002), black, 0, -.044, .02); B.a(CX(.0042, -.022, .022, 10), black, 0, .0, .02); B.a(RB(.005, .006, .016, .002), steel, .0205, -.03, -.0);
  screwL(B, steel, .018, .09, 1); screwL(B, steel, .018, .09, -1); screwL(B, steel, -.02, -.1, -1); pin(B, black, -.024, .0, .0024, .04);
  // barrel (tapered), ventilated rib, bead, mag tube, barrel band, mag cap
  B.a(L([[.0155, -.1], [.0155, -.4], [.0143, -.55], [.0138, -.8], [.0125, -.812]], 18), gun, 0, .013, 0);
  B.a(E([[-.115, .0285], [-.8, .0285], [-.8, .0215], [-.115, .0215]], .0088, { r: .0008, b: .0006 }), black, 0, .0, 0);
  B.a(SPH(.0042, 8), brass, 0, .0412, -.795); B.a(RB(.003, .014, .003, .0008), brass, 0, .0345, -.795);
  B.a(L([[.0128, -.1], [.0128, -.715]], 14), gun, 0, -.0215, 0);
  B.a(L([[.0172, -.708], [.0172, -.742], [.0145, -.745], [0, -.745]], 16), steel, 0, -.0215, 0);
  B.a(L([[.019, -.69], [.019, -.704], [.0152, -.704], [.0152, -.69]], 18), black, 0, .0, 0, 0, 0, 0, [1, 1, 1]);
  B.a(TOR(.006, .0016, 12), steel, 0, -.044, -.724, 0, Math.PI / 2, 0);
  // stock + wrist + pistol-style grip, buttplate
  B.a(E([[.108, .032, .02], [.2, .029, .06], [.33, .02, .08], [.46, .006, .014], [.495, .004, .004], [.502, -.106, .004], [.488, -.118, .014], [.33, -.078, .08], [.2, -.056, .06], [.108, -.044, .02]], .032, { r: .007, b: .002 }), walnut);
  B.a(E([[.498, .006], [.512, .004], [.52, -.112], [.502, -.12]], .045, { r: .003, b: .0015 }), rubber);
  B.a(E([[.075, -.04], [.112, -.04], [.13, -.122], [.108, -.14], [.078, -.132], [.066, -.06]], .034, { r: .007, b: .002 }), walnut);
  tguard(B, gun, .02, -.062, -.043, .04, .006); trigger(B, black, .004, -.043, .025);
  swivel(B, steel, 0, -.07, .48);
  B.done();
  // pump forend (ribbed) + action bars, in a group so it slides
  P.pump = new THREE.Group(); g.add(P.pump); const PB = GB(P.pump);
  const fp = [[0, -.282]]; for (let z = -.286; z >= -.44; z -= .004) { const k = Math.sin((z + .286) * 2 * Math.PI / .02); fp.push([.0295 + (k > 0 ? .0016 : 0) * (k > .4 ? 1 : k / .4), z]); } fp.push([.0285, -.444], [0, -.444]);
  PB.a(L(fp, 24), walnutC, 0, -.0215, 0);
  PB.a(L([[.019, -.27], [.019, -.282], [.0145, -.282], [.0145, -.27]], 18), black, 0, -.0215, 0);
  for (const sx of [-1, 1]) PB.a(CY(.0036, -.12, -.285, 8), steel, sx * .0185, -.0215, 0);
  PB.done(); leftHand(P.pump, 0, -.05, -.36, 0, { yb: -.003, hw: .029 });
  rightHand(g, 0, -.12, .115, -.32, { zf: -.036, zb: .015, yb: -.012 });
  P.shell = new THREE.Group(); g.add(P.shell); const SB = GB(P.shell); SB.a(CY(.0095, -.025, .025, 12), NM.shotgun.shellRed); SB.a(CY(.0098, .025, .036, 12), brass); SB.done(); P.shell.visible = false;
  const mz = new THREE.Object3D(); mz.position.set(0, .013, -.82); g.add(mz); const ej = new THREE.Object3D(); ej.position.set(.025, .01, .0); g.add(ej);
  return { g, P, muzzle: mz, eject: ej, sightY: .056, rearZ: -.02, flash: 1.5 };
}
function buildPistol() {
  const g = new THREE.Group(), P = {}, B = GB(g), { steel, gun, park, black, poly, rubber } = NM.pistol;
  // slide group: slide with serrations, ejection port, sights, hammer, barrel
  P.slide = new THREE.Group(); g.add(P.slide); const S = GB(P.slide);
  S.a(E([[.067, .0465], [.067, .0135], [-.134, .0135], [-.134, .039], [-.126, .0465]], .03, { r: .0035, b: .0018 }), black);
  S.a(E([[.06, .0485], [-.115, .0485], [-.115, .0455], [.06, .0455]], .0105, { r: .0005, b: .0004 }), steel);
  for (let i = 0; i < 7; i++) { S.a(RB(.0316, .028, .0022, .0007), rubber, 0, .0305, .0215 + i * .0072); }
  for (let i = 0; i < 4; i++) { S.a(RB(.0316, .02, .0018, .0006), rubber, 0, .0325, -.108 + i * .0062); }
  S.a(RB(.0034, .014, .052, .003), steel, .0152, .036, -.03); S.a(RB(.0034, .014, .052, .003), rubber, -.0152, .036, -.03, 0, 0, 0, 0.001);
  S.a(E([[.056, .0545], [.062, .0545], [.064, .0485], [.052, .0485]], .014, { r: .0008, b: .0005 }), black);
  S.a(E([[.056, .0485], [.0465, .0485], [.0465, .0545], [.0485, .0545], [.0485, .0525], [.0535, .0525], [.0535, .0545], [.056, .0545]], .014, { r: .0003, b: 0 }), black);
  S.a(E([[-.12, .0585], [-.124, .0585], [-.128, .0485], [-.116, .0485]], .005, { r: .0005, b: .0004 }), steel);
  S.a(E([[.072, .0415], [.082, .036], [.083, .0315], [.07, .033]], .006, { r: .001, b: .0007 }), steel);
  S.a(L([[.0058, -.134], [.0058, -.153]], 12), steel, 0, .0275, 0);
  S.a(L([[.0105, -.13], [.0105, -.14], [.0062, -.14], [.0062, -.13]], 14), steel, 0, .0275, 0);
  S.done();
  // frame, grip (stippled via bump), trigger guard, trigger, mag baseplate, controls
  B.a(E([[.0625, .0135], [.0625, -.004], [-.01, -.0045], [-.113, -.0045], [-.113, .0135]], .029, { r: .0025 }), poly);
  B.a(E([[.07, .012], [.012, .0125], [.0125, -.014], [.03, -.118], [.092, -.118], [.077, -.02], [.082, .0], [.0745, .014]], .031, { r: .006, b: .002 }), poly);
  B.a(E([[.03, -.118], [.094, -.118], [.095, -.127], [.03, -.127]], .0305, { r: .0025 }), black);
  B.a(RB(.0034, .02, .01, .002), steel, .0165, -.012, .0165); B.a(CY(.004, 0, .002, 10), steel, .0165, -.024, .0285, 0, Math.PI / 2, 0);
  B.a(E([[.003, .01], [.032, .006], [.036, .003], [.0, .0]], .0032, { r: .0008, b: .0005 }), steel, -.0155, .0, .0);
  tguard(B, poly, .0155, -.036, -.0045, .034, .0066); trigger(B, steel, .0, -.0045, .022);
  B.a(RB(.0036, .006, .026, .002), black, .0156, .008, .04); B.a(RB(.032, .007, .014, .002), black, 0, -.0005, -.112);
  B.a(SPH(.0022, 7), steel, .0156, .004, -.04); B.a(SPH(.0022, 7), steel, -.0156, .004, -.04); B.a(TOR(.0045, .0013, 12), steel, 0, -.121, .09, Math.PI / 2, 0, 0);
  B.done();
  rightHand(g, 0, -.045, .068, -.2, { zf: -.05, zb: .012, yb: -.058 }); rightHand(g, 0, -.045, .068, -.2, { zf: -.05, zb: .012, yb: -.058, mir: true, side: 'L', nf: 3, lift: -.012, El: [-.15, -.3, .55] });
  const mz = new THREE.Object3D(); mz.position.set(0, .0275, -.154); g.add(mz); const ej = new THREE.Object3D(); ej.position.set(.018, .035, -.02); g.add(ej);
  P.mag = null; return { g, P, muzzle: mz, eject: ej, sightY: .0545, rearZ: .052, flash: .55 };
}
function buildSniper() {
  const g = new THREE.Group(), P = {}, B = GB(g), { steel, gun, park, black, poly, rubber, walnut, lens } = NM.sniper;
  // round receiver w/ ejection port, tapered barrel, muzzle brake
  B.a(L([[.0192, .1], [.0192, -.07], [.0165, -.075], [.0165, -.2]], 22), park, 0, .004, 0);
  B.a(RB(.004, .016, .05, .004), black, .0185, .008, -.015);
  B.a(CY(.0192, .1, .122, 20), park, 0, .004, 0); B.a(E([[.052, .018], [.01, .018], [.01, .0], [.052, -.006]], .0215, { r: .003 }), park, 0, .0, 0);
  B.a(L([[.0132, -.19], [.0132, -.3], [.0112, -.55], [.0098, -.8], [.0108, -.806], [.0108, -.83], [0, -.83]], 18), gun, 0, .004, 0);
  B.a(L([[.0125, -.82], [.0158, -.826], [.0158, -.876], [.0128, -.885], [0, -.885]], 18), black, 0, .004, 0);
  for (let k = 0; k < 3; k++) B.a(RB(.0022, .008, .016, .001), rubber, 0, .004, -.84 - k * .014, 0, 0, 0, [1, 1, 1], 0), B.a(RB(.034, .002, .008, .0008), rubber, 0, .004, -.84 - k * .014);
  B.a(CY(.0185, -.172, -.188, 18), steel, 0, .004, 0);
  // wood stock: forend, action bed, comb with cheek rise, butt; grip; magazine; guard
  B.a(E([[-.5, -.004], [-.5, -.05], [-.38, -.056], [-.15, -.058], [-.03, -.062], [.07, -.064], [.115, -.056], [.12, -.012], [.115, .0], [.06, -.003], [-.03, -.002], [-.28, -.003], [-.4, -.002], [-.46, -.004]], .05, { r: .01 }), walnut);
  B.a(E([[.1, .006, .02], [.2, .014, .06], [.29, .034, .05], [.36, .032, .035], [.4, .016, .012], [.412, .012, .004], [.418, -.114, .004], [.4, -.12, .014], [.3, -.092, .08], [.22, -.062, .06], [.11, -.056, .02]], .046, { r: .014, b: .0022 }), walnut);
  B.a(E([[.406, .014], [.42, .01], [.426, -.118], [.41, -.124]], .047, { r: .003, b: .0015 }), rubber);
  B.a(E([[.07, -.052], [.115, -.052], [.134, -.128], [.11, -.148], [.078, -.14], [.062, -.07]], .036, { r: .008, b: .002 }), walnut);
  B.a(E([[.056, -.062], [-.01, -.062], [-.012, -.08], [.052, -.082]], .034, { r: .004 }), black);
  tguard(B, gun, .026, -.05, -.062, .036, .006); trigger(B, black, .004, -.062, .024);
  swivel(B, steel, 0, -.062, .38); B.a(CX(.0035, -.01, .01, 8), steel, 0, -.056, -.34); B.a(SPH(.0042, 8), steel, .0, -.062, -.46);
  pin(B, steel, -.012, .085, .0024, .04); pin(B, steel, -.012, -.02, .0024, .04);
  // scope: tube, bell ends, turrets, rings
  B.a(L([[.0172, .15], [.0172, -.14]], 24), black, 0, .092, 0);
  B.a(L([[.0172, -.14], [.021, -.17], [.0265, -.215], [.0275, -.235], [.0255, -.236], [.0245, -.232]], 24), black, 0, .092, 0);
  B.a(L([[.0172, .14], [.0195, .165], [.0225, .185], [.0235, .195], [.0215, .196]], 24), black, 0, .092, 0);
  B.a(L([[.022, .005], [.022, -.03], [.0172, -.03], [.0172, .005]], 24), black, 0, .092, 0);
  B.a(L([[.0142, -.0485], [.0142, -.062], [.0172, -.062], [.0172, -.0485]], 22), steel, 0, .092, 0);
  B.a(CY(.0077, 0, .016, 18), black, 0, .106, -.015, -Math.PI / 2, 0, 0); B.a(CY(.0088, 0, .005, 18), steel, 0, .121, -.015, -Math.PI / 2, 0, 0);
  B.a(CY(.0075, 0, .014, 18), black, .018, .092, -.015, 0, Math.PI / 2, 0); B.a(CY(.0085, 0, .004, 18), steel, .032, .092, -.015, 0, Math.PI / 2, 0);
  for (const z of [-.105, .06]) { B.a(EH([[.014, .06], [.014, .115], [-.014, .115], [-.014, .06]], [[.0095, .068], [.0095, .1], [-.0095, .1], [-.0095, .068]], .034, { r: .004, hr: .002 }), black, 0, 0, z, 0, 0, 0, 1); B.a(RB(.028, .008, .028, .003), black, 0, .062, z); }
  B.a(RB(.02, .01, .1, .003), black, 0, .0585, -.02);
  B.a(CY(.0016, 0, .018, 6), steel, .0, .096, .18, 0, 0, 0);
  B.done();
  const l1 = meshAt(g, new THREE.CircleGeometry(.0245, 24), lens, 0, .092, -.2365); l1.rotation.y = Math.PI; const l2 = meshAt(g, new THREE.CircleGeometry(.0165, 20), lens, 0, .092, .1965);
  // bolt (group): bolt body + shroud, with swept handle and round knob (separate group so it rotates)
  P.bolt = new THREE.Group(); P.bolt.position.set(0, .018, .08); g.add(P.bolt); const BB = GB(P.bolt);
  BB.a(L([[.0086, -.05], [.0086, .04], [.0105, .042], [.0105, .075], [.0075, .088], [0, .088]], 16), steel);
  BB.done();
  P.handle = new THREE.Group(); P.handle.position.set(.0, 0, .03); P.bolt.add(P.handle); const HB = GB(P.handle);
  HB.a(CX(.0044, .008, .052, 10), steel, 0, -.002, 0, 0, 0, -.28); HB.a(SPH(.0125, 14), steel, .06, -.016, 0); HB.a(CX(.0065, .0, .012, 12), steel, 0, 0, 0); HB.done();
  P.shell = new THREE.Group(); g.add(P.shell); const SB = GB(P.shell); SB.a(CY(.0058, -.03, .03, 10), NM.sniper.brass); SB.a(L([[.0058, -.03], [.0045, -.05], [.0, -.055]], 10), steel); SB.done(); P.shell.visible = false;
  const mz = new THREE.Object3D(); mz.position.set(0, .004, -.89); g.add(mz); const ej = new THREE.Object3D(); ej.position.set(.025, .02, .05); g.add(ej);
  rightHand(g, 0, -.135, .105, -.35, { zf: -.023, zb: .032, yb: -.012 }); leftHand(g, 0, -.1, -.3, 0, { yb: .043, hw: .025 });
  return { g, P, muzzle: mz, eject: ej, sightY: .092, rearZ: .17, flash: 1.3 };
}
function buildGL() {
  const g = new THREE.Group(), P = {}, B = GB(g), { steel, gun, park, black, poly, rubber, walnut, walnutC, brass } = NM.gl;
  // receiver w/ hinge, latch lever, folding leaf sight, wood stock, grip, guard
  B.a(E([[.118, .034], [-.028, .034], [-.034, .028], [-.034, -.026], [-.0, -.034], [.118, -.03]], .042, { r: .006 }), gun, 0, .006, 0);
  B.a(CX(.0075, -.026, .026, 14), steel, 0, .012, -.026); B.a(CX(.0045, -.03, .03, 10), black, 0, .012, -.026);
  B.a(E([[.06, .006], [-.02, .006], [-.026, .0], [-.02, -.006], [.06, -.006]], .006, { r: .002, b: .001 }), steel, .0235, .042, 0, 0, 0, 0);
  B.a(E([[.11, .006], [.05, .006], [.04, 0], [.05, -.007], [.11, -.007]], .008, { r: .002, b: .001 }), steel, 0, .0405, 0);
  B.a(E([[.04, .036], [.026, .036], [.026, .0805], [.03, .0765], [.036, .0765], [.04, .0805]], .0075, { r: .0008, b: .0005 }), steel, 0, .0, 0);
  B.a(E([[.05, .04], [.016, .04], [.016, .044], [.05, .044]], .02, { r: .002 }), black);
  for (const sx of [-1, 1]) B.a(SPH(.003, 8), steel, sx * .0225, .012, -.026);
  B.a(E([[.108, .028], [.22, .026], [.32, .02], [.4, .006], [.41, .0], [.416, -.102], [.4, -.114], [.3, -.082], [.2, -.056], [.108, -.04]], .042, { r: .007, b: .002 }), walnut);
  B.a(E([[.404, .01], [.418, .006], [.426, -.108], [.41, -.118]], .045, { r: .003, b: .0015 }), rubber);
  B.a(E([[.07, -.04], [.108, -.04], [.126, -.112], [.104, -.13], [.075, -.12], [.062, -.06]], .034, { r: .007, b: .002 }), walnut);
  tguard(B, gun, .026, -.034, -.034, .036, .006); trigger(B, black, .004, -.034, .024); swivel(B, steel, 0, -.04, .39);
  B.done();
  // barrel group (hinged): fat lathed tube, muzzle, forend, front sight
  P.barrel = new THREE.Group(); P.barrel.position.set(0, .016, -.01); g.add(P.barrel); const BB = GB(P.barrel);
  BB.a(L([[.0235, .016], [.0235, -.03], [.0215, -.05], [.0215, -.36], [.0238, -.378], [.0238, -.4], [.0205, -.402], [.0185, -.4]], 28), gun);
  BB.a(L([[.0245, -.395], [.0245, -.41], [.0215, -.41], [.0215, -.395]], 24), black);
  BB.a(L([[.0245, -.02], [.0245, -.03], [.0225, -.03], [.0225, -.02]], 24), steel);
  BB.a(X([[-.026, -.004], [-.0305, .012], [-.026, .028], [.026, .028], [.0305, .012], [.026, -.004]], .15, { r: .008, b: .0015 }), walnutC, 0, -.044, -.11);
  BB.a(E([[-.04, -.014], [-.17, -.014], [-.17, -.02], [-.04, -.02]], .034, { r: .002 }), steel, 0, -.018, 0);
  BB.a(E([[-.39, .034], [-.396, .034], [-.4, .0235], [-.388, .0235]], .004, { r: .0006, b: .0004 }), steel, 0, 0, 0);
  BB.a(E([[-.36, .0215], [-.365, .0215], [-.368, .0325], [-.361, .0325]], .01, { r: .0006, b: .0004 }), black);
  BB.done();
  P.shell = new THREE.Group(); g.add(P.shell); const SB = GB(P.shell); SB.a(CY(.0195, -.027, .027, 16), brass); SB.a(CY(.0205, .027, .036, 16), steel); SB.a(L([[.0155, -.027], [.0075, -.062], [0, -.066]], 14), black); SB.done(); P.shell.visible = false;
  rightHand(g, 0, -.115, .105, -.32, { zf: -.026, zb: .022, yb: -.012 }); leftHand(g, 0, -.095, -.12, 0, { yb: .063, hw: .029 });
  const mz = new THREE.Object3D(); mz.position.set(0, .016, -.43); P.barrel.add(mz); mz.position.set(0, 0, -.42); const ej = new THREE.Object3D(); ej.position.set(0, .03, .05); g.add(ej);
  return { g, P, muzzle: mz, eject: ej, sightY: .08, rearZ: .03, flash: 1.0 };
}
// glowing strips, rings and sight dots per blaster
function addNeon(id, b) {
  const g = NM[id].glow, g2 = NM[id].glow2, P = b.P;
  const gs = (B, m, x, y, z0, z1, h = .0035, w = .0016) => B.a(RB(w, h, Math.abs(z1 - z0), Math.min(w, h) * .45), m, x, y, (z0 + z1) / 2);
  const gr = (B, m, r, y, z, t = .0018) => B.a(TOR(r, t, 28), m, 0, y, z);
  const dot = (B, m, x, y, z, r = .0022) => B.a(SPH(r, 8), m, x, y, z);
  const B = GB(b.g), S2 = [-1, 1];
  if (id === 'rifle') { for (const sx of S2) { gs(B, g, sx * .0182, .02, .09, -.2); gs(B, g, sx * .0212, -.012, .17, .31, .004); } gs(B, g2, 0, .0735, .07, -.07, .0016, .006);
    for (const z of [-.25, -.31, -.37, -.43]) gr(B, g, .0328, 0, z); gr(B, g2, .0158, 0, -.808, .0015); dot(B, g2, 0, .0855, -.4915); gr(B, g2, .0075, .082, .057, .0012); }
  if (id === 'ak') { for (const sx of S2) { gs(B, g, sx * .0208, -.012, .1, -.25); gs(B, g, sx * .0281, -.004, -.275, -.45, .003); gs(B, g, sx * .0185, -.022, .19, .40, .004); }
    gr(B, g2, .0152, -.002, -.668); gr(B, g2, .0158, 0, -.59); dot(B, g2, 0, .069, -.622); dot(B, g2, 0, .067, -.203, .0018); }
  if (id === 'shotgun') { gs(B, g, 0, .0292, -.12, -.79, .0016, .004); for (const sx of S2) { gs(B, g, sx * .0195, .002, .1, -.1, .004); gs(B, g2, sx * .0165, -.025, .2, .44, .004); } gr(B, g2, .0175, .013, -.79);
    const PB = GB(P.pump); for (const z of [-.29, -.36, -.43]) gr(PB, g, .0318, -.0215, z); PB.done(); }
  if (id === 'pistol') { const S = GB(P.slide); for (const sx of S2) { gs(S, g, sx * .0155, .026, .05, -.125, .003); dot(S, g2, sx * .0035, .056, -.121, .0016); dot(S, g2, sx * .005, .0535, .058, .0016); } S.done();
    for (const sx of S2) gs(B, g2, sx * .0151, .005, .055, -.105, .0025); }
  if (id === 'sniper') { gr(B, g, .0135, .004, -.3); gr(B, g, .0122, .004, -.45); gr(B, g, .011, .004, -.6); gr(B, g2, .0162, .004, -.86);
    gr(B, g, .0278, .092, -.234); gr(B, g, .0238, .092, .194); gr(B, g2, .0176, .092, -.1);
    for (const sx of S2) { gs(B, g, sx * .0232, -.03, .12, .36, .004); gs(B, g2, sx * .0252, -.03, -.46, -.05, .003); } }
  if (id === 'gl') { const BB = GB(P.barrel); for (const z of [-.1, -.2, -.3]) gr(BB, g, .0222, 0, z); gr(BB, g2, .0246, 0, -.4); BB.done();
    for (const sx of S2) { gs(B, g2, sx * .0212, .01, .1, -.02, .004); gs(B, g, sx * .0212, -.03, .15, .38, .004); } }
  B.done();
}
function addEmitter(id, b) { const em = new THREE.Mesh(new THREE.SphereGeometry(id === 'gl' ? .02 : id === 'sniper' ? .011 : .008, 12, 8), NM[id].glow2); b.muzzle.add(em); const rg = new THREE.Mesh(new THREE.TorusGeometry(id === 'gl' ? .03 : .014, .0016, 8, 24), NM[id].glow); b.muzzle.add(rg); }
const VM_BUILD = { rifle: buildRifle, ak: buildAK, shotgun: buildShotgun, pistol: buildPistol, sniper: buildSniper, gl: buildGL };
const vm = new THREE.Group(); wScene.add(vm);
const flashMat = new THREE.MeshBasicMaterial({ map: TEX.flash, color: new THREE.Color().setRGB(2.2, 1.7, 0.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
// weapon definitions: gameplay + view
const WDEF = [
  { id: 'rifle', name: 'PHOTON RIFLE', short: 'PHOTON', mode: 'AUTO', auto: true, cd: 60 / 630, mag: 30, res0: 150, resMax: 240, reload: 1.95, dmg: 30, hdmg: 95, spHip: 0.012, spAds: 0.0006, bloomAdd: 0.004, bloomMax: 0.028, recV: 0.011, recH: 0.004, adsFov: 52, adsDist: .28, hip: [0.17, -0.19, -0.42], kick: 0.045, sound: 'rifle' },
  { id: 'ak', name: 'ARC CANNON', short: 'ARC', mode: 'HEAVY AUTO', auto: true, cd: 0.1, mag: 30, res0: 120, resMax: 210, reload: 2.2, dmg: 40, hdmg: 125, spHip: 0.016, spAds: 0.001, bloomAdd: 0.007, bloomMax: 0.045, recV: 0.024, recH: 0.007, adsFov: 54, adsDist: .28, hip: [0.17, -0.19, -0.4], kick: 0.06, sound: 'ak' },
  { id: 'shotgun', name: 'SCATTER LASER', short: 'SCATTER', mode: 'SPREAD', auto: false, cd: 0.85, mag: 6, res0: 30, resMax: 48, reload: 0.5, shell: true, pellets: 9, dmg: 17, hdmg: 36, spHip: 0.055, spAds: 0.04, bloomAdd: 0, bloomMax: 0, recV: 0.07, recH: 0.01, adsFov: 62, adsDist: .28, hip: [0.17, -0.19, -0.4], kick: 0.1, sound: 'shotgun', range: 40 },
  { id: 'pistol', name: 'ION SIDEARM', short: 'ION', mode: 'SEMI', auto: false, cd: 0.14, mag: 15, res0: 60, resMax: 150, reload: 1.45, dmg: 27, hdmg: 85, spHip: 0.009, spAds: 0.0008, bloomAdd: 0.006, bloomMax: 0.025, recV: 0.02, recH: 0.006, adsFov: 62, adsDist: .28, hip: [0.12, -0.12, -0.34], kick: 0.04, sound: 'pistol', range: 90 },
  { id: 'sniper', name: 'LANCER BEAM RIFLE', short: 'LANCER', mode: 'CHARGED BEAM', auto: false, cd: 1.25, mag: 5, res0: 20, resMax: 30, reload: 3.0, dmg: 150, hdmg: 500, spHip: 0.03, spAds: 0, bloomAdd: 0, bloomMax: 0, recV: 0.05, recH: 0.004, adsFov: 13, adsDist: .3, hip: [0.17, -0.19, -0.42], kick: 0.09, sound: 'sniper', scope: true },
  { id: 'gl', name: 'PLASMA MORTAR', short: 'MORTAR', mode: 'PLASMA ARC', auto: false, cd: 0.5, mag: 1, res0: 8, resMax: 18, reload: 2.2, dmg: 0, hdmg: 0, spHip: 0, spAds: 0, bloomAdd: 0, bloomMax: 0, recV: 0.035, recH: 0.004, adsFov: 62, adsDist: .28, hip: [0.17, -0.19, -0.42], kick: 0.08, sound: 'gl', launcher: true }
];
WDEF.forEach((w, i) => {
  w.key = i + 1; w.color = PAL[w.id].c; w.fm = flashMat.clone(); w.fm.color = new THREE.Color(PAL[w.id].glow).multiplyScalar(2.6); const b = VM_BUILD[w.id](); addNeon(w.id, b); addEmitter(w.id, b); w.vm = b; b.g.visible = false; vm.add(b.g); b.g.userData.rest = {};
  w.ads = new V3(0, -b.sightY, -(w.adsDist + b.rearZ * 0 + b.rearZ) + 0); w.ads.z = -w.adsDist - b.rearZ; w.hipV = new V3(...w.hip);
  const fl = new THREE.Group(); fl.visible = false; b.muzzle.add(fl); b.flashG = fl; const s = b.flash;
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(.2 * s, .2 * s), w.fm); fl.add(f1); const f2 = new THREE.Mesh(new THREE.PlaneGeometry(.09 * s, .34 * s), w.fm); f2.rotation.y = Math.PI / 2; f2.position.z = -.08 * s; fl.add(f2); const f3 = f2.clone(); f3.rotation.set(0, Math.PI / 2, Math.PI / 2); fl.add(f3);
  w.mag_ = w.mag; w.st = { mag: w.mag, res: w.res0 };
});
// ejected casings in viewmodel space
const casings = []; const casGeo = new THREE.CylinderGeometry(.0045, .0045, .02, 6);
for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(casGeo, WM.brass); m.visible = false; wScene.add(m); casings.push({ m, v: new V3(), life: 0 }); }
const _ejv = new V3();
function ejectCasing(w) { /* energy weapons: no casings */ }
function updateCasings(dt) { for (const c of casings) { if (c.life <= 0) continue; c.life -= dt; c.v.y -= 6 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += 12 * dt; c.m.rotation.z += 9 * dt; if (c.life <= 0) c.m.visible = false; } }
