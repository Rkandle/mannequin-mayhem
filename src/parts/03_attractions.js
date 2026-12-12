// ================= v17j: CAROUSEL + FOUNTAIN DETAIL =================
// Carousel: neon-lit scalloped canopy edge with chasing bulbs, rounding board panels, mirrored centre column, finial,
// instanced detailed horses (2 paint schemes x 4) on twisted brass poles that bob as the carousel turns.
// Fountain: neon rings on the outer basin rim, the basin foot and the upper bowl rim, underwater accent lights, tile trim.
// Shape, collider and (silent) behaviour of both are unchanged. Local RNG only (the level's Math.random sequence is untouched).
const ATTR = { car: null, fount: null };
function horseGeo(v) {
  const P = [],
    pal = [
      {
        body: 0xf4efe6,
        mane: 0xe8b840,
        saddle: 0xd8204a,
        blanket: 0x3fd8ff,
        gem: [0xff3fb4, 0x3ff0ff, 0xffd84a],
      },
      {
        body: 0xd9c09a,
        mane: 0xfaf6ee,
        saddle: 0x2ab8e8,
        blanket: 0xff4fb8,
        gem: [0xa66bff, 0x6dff8a, 0xff3fb4],
      },
    ][v];
  const GOLD = 0xd8b048,
    DARK = 0x1a1216,
    S = (r, w = 12, h = 8) => new THREE.SphereGeometry(r, w, h);
  ePart(P, S(0.5, 16, 12), pal.body, [0, 0, 0], null, [0.36, 0.46, 1.0]); // barrel
  ePart(P, S(0.5, 14, 10), pal.body, [0, 0.04, 0.3], null, [0.34, 0.44, 0.5]); // chest
  ePart(P, S(0.5, 14, 10), pal.body, [0, 0.03, -0.32], null, [0.37, 0.45, 0.5]); // rump
  eLimb(P, [0, 0.12, 0.36], [0, 0.55, 0.6], 0.13, pal.body); // neck
  ePart(P, S(0.11, 14, 10), pal.body, [0, 0.6, 0.64], null, [0.85, 1, 1.15]); // skull
  eLimb(P, [0, 0.6, 0.66], [0, 0.43, 0.94], 0.085, pal.body); // face
  ePart(P, S(0.075, 12, 8), pal.body, [0, 0.42, 0.95], null, [1, 0.9, 1.1]); // muzzle
  for (const s of [-1, 1]) {
    ePart(
      P,
      new THREE.ConeGeometry(0.035, 0.13, 6),
      pal.body,
      [s * 0.05, 0.75, 0.6],
      [-0.2, 0, s * 0.25],
    );
    ePart(P, S(0.02, 6, 4), DARK, [s * 0.075, 0.62, 0.72]);
    ePart(P, S(0.012, 6, 4), DARK, [s * 0.035, 0.4, 1.01]);
  }
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    ePart(
      P,
      new THREE.BoxGeometry(0.05, 0.14, 0.11),
      pal.mane,
      [0, 0.69 - t * 0.44, 0.58 - t * 0.27],
      [-0.9 + t * 0.2, 0, i % 2 ? 0.12 : -0.12],
    );
  }
  ePart(P, new THREE.BoxGeometry(0.05, 0.08, 0.09), pal.mane, [0, 0.71, 0.71], [0.4, 0, 0]); // forelock
  const leg = (a, b, c) => {
    eLimb(P, a, b, 0.06, pal.body);
    eLimb(P, b, c, 0.045, pal.body);
    ePart(P, S(0.05, 8, 6), GOLD, c, null, [1, 0.8, 1.2]);
  };
  for (const s of [-1, 1]) {
    leg([s * 0.1, -0.12, 0.36], [s * 0.1, -0.36, 0.53], [s * 0.1, -0.5, 0.38]);
    leg([s * 0.1, -0.12, -0.36], [s * 0.1, -0.4, -0.48], [s * 0.1, -0.68, -0.62]);
  }
  eLimb(P, [0, 0.1, -0.5], [0, -0.22, -0.7], 0.065, pal.mane);
  eLimb(P, [0, -0.22, -0.7], [0, -0.42, -0.66], 0.05, pal.mane); // tail
  // tack: blanket, saddle, pommel, cantle, girth, breast collar with jewels, bridle, reins, stirrups
  ePart(P, new THREE.BoxGeometry(0.5, 0.02, 0.6), GOLD, [0, 0.205, 0]);
  ePart(P, new THREE.BoxGeometry(0.46, 0.03, 0.56), pal.blanket, [0, 0.22, 0]);
  ePart(P, new THREE.BoxGeometry(0.38, 0.08, 0.4), pal.saddle, [0, 0.26, -0.02]);
  ePart(P, new THREE.BoxGeometry(0.3, 0.12, 0.06), pal.saddle, [0, 0.33, -0.2]);
  ePart(P, new THREE.BoxGeometry(0.12, 0.12, 0.07), GOLD, [0, 0.33, 0.18]);
  ePart(
    P,
    new THREE.TorusGeometry(0.215, 0.014, 4, 18),
    GOLD,
    [0, 0.0, 0.08],
    null,
    [0.85, 1.05, 1],
  );
  ePart(
    P,
    new THREE.TorusGeometry(0.2, 0.016, 4, 18, Math.PI),
    pal.saddle,
    [0, 0.1, 0.42],
    [0, 0, Math.PI],
    [0.9, 0.8, 1],
  );
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.15 + (0.7 * i) / 4);
    ePart(P, S(0.028, 8, 6), pal.gem[i % 3], [Math.cos(a) * 0.18, 0.1 - Math.sin(a) * 0.16, 0.45]);
  }
  ePart(P, new THREE.TorusGeometry(0.08, 0.012, 4, 14), pal.saddle, [0, 0.45, 0.88], [-0.55, 0, 0]);
  ePart(P, new THREE.TorusGeometry(0.11, 0.012, 4, 14), pal.saddle, [0, 0.62, 0.66], [-0.3, 0, 0]);
  for (const s of [-1, 1]) {
    eLimb(P, [s * 0.075, 0.43, 0.9], [s * 0.1, 0.33, 0.2], 0.009, pal.saddle);
    ePart(P, S(0.02, 6, 4), GOLD, [s * 0.08, 0.43, 0.9]);
    eLimb(P, [s * 0.19, 0.24, 0], [s * 0.23, -0.12, 0], 0.008, DARK);
    ePart(
      P,
      new THREE.TorusGeometry(0.04, 0.008, 4, 10),
      GOLD,
      [s * 0.23, -0.15, 0],
      [0, Math.PI / 2, 0],
    );
  }
  // painted accents: gem studs + flowers on the flanks
  for (const s of [-1, 1]) {
    [
      [0.05, 0.15],
      [0.12, -0.1],
      [-0.02, -0.28],
    ].forEach(([y, z], i) => ePart(P, S(0.03, 8, 6), pal.gem[i % 3], [s * 0.17, y, z]));
    ePart(P, S(0.06, 10, 6), pal.gem[0], [s * 0.165, -0.06, -0.36], null, [0.3, 1, 1]);
    ePart(P, S(0.05, 10, 6), pal.gem[1], [s * 0.15, 0.18, 0.4], null, [0.3, 1, 1]);
  }
  return eMerge(P);
}
class AttrHelix extends THREE.Curve {
  constructor(r, h, turns) {
    super();
    this.r = r;
    this.h = h;
    this.t = turns;
  }
  getPoint(t, o = new THREE.Vector3()) {
    const a = t * this.t * 6.2832;
    return o.set(Math.cos(a) * this.r, -this.h / 2 + t * this.h, Math.sin(a) * this.r);
  }
}
function poleGeo() {
  const P = [],
    BR = 0xd8b048;
  ePart(P, new THREE.CylinderGeometry(0.032, 0.032, 4.2, 8), BR, [0, 0, 0]);
  P.push({
    g: new THREE.TubeGeometry(new AttrHelix(0.036, 4.0, 22), 260, 0.011, 4, false),
    c: 0xf0d070,
    m: new THREE.Matrix4(),
  });
  for (const y of [2.1, -2.1]) ePart(P, new THREE.SphereGeometry(0.06, 10, 8), BR, [0, y, 0]);
  return eMerge(P);
}
function attrCanvas(kind) {
  if (kind === 'board') {
    const [c, g] = mkc(1024, 128);
    g.fillStyle = '#1a0b30';
    g.fillRect(0, 0, 1024, 128);
    for (let i = 0; i < 8; i++) {
      const x0 = i * 128;
      g.fillStyle = '#2a1248';
      g.fillRect(x0 + 8, 14, 112, 100);
      g.strokeStyle = '#d8b048';
      g.lineWidth = 5;
      g.strokeRect(x0 + 8, 14, 112, 100);
      if (i % 2) {
        const gr = g.createLinearGradient(0, 30, 0, 98);
        gr.addColorStop(0, '#d8fbff');
        gr.addColorStop(1, '#5aa8c8');
        g.fillStyle = gr;
        g.beginPath();
        g.ellipse(x0 + 64, 64, 34, 32, 0, 0, 7);
        g.fill();
        g.strokeStyle = '#ff3fb4';
        g.lineWidth = 4;
        g.stroke();
      } else {
        g.save();
        g.shadowColor = '#ff3fb4';
        g.shadowBlur = 12;
        g.fillStyle = '#ff3fb4';
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * 6.283 - 1.57,
            r = k % 2 ? 14 : 32;
          g.lineTo(x0 + 64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
        g.restore();
      }
      g.fillStyle = '#d8b048';
      for (const [dx, dy] of [
        [18, 22],
        [110, 22],
        [18, 106],
        [110, 106],
      ]) {
        g.beginPath();
        g.arc(x0 + dx, dy, 5, 0, 7);
        g.fill();
      }
    }
    g.fillStyle = '#d8b048';
    g.fillRect(0, 0, 1024, 6);
    g.fillRect(0, 122, 1024, 6);
    eNoise(g, 1024, 128, 6);
    return c;
  }
  if (kind === 'column') {
    const [c, g] = mkc(256, 256);
    g.fillStyle = '#1a0b30';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2; i++) {
      const x0 = i * 128;
      const gr = g.createLinearGradient(x0, 0, x0 + 128, 0);
      gr.addColorStop(0, '#6a8a9a');
      gr.addColorStop(0.5, '#e8f8ff');
      gr.addColorStop(1, '#6a8a9a');
      g.fillStyle = gr;
      g.fillRect(x0 + 18, 20, 92, 216);
      g.strokeStyle = '#d8b048';
      g.lineWidth = 8;
      g.strokeRect(x0 + 14, 16, 100, 224);
      g.fillStyle = i ? '#3ff0ff' : '#ff3fb4';
      g.beginPath();
      g.arc(x0 + 64, 8, 6, 0, 7);
      g.arc(x0 + 64, 248, 6, 0, 7);
      g.fill();
    }
    return c;
  }
  if (kind === 'tile') {
    const [c, g] = mkc(256, 64);
    const cols = ['#e8f4f4', '#3ff0ff', '#e8f4f4', '#ff3fb4', '#e8f4f4', '#2a7a9a'];
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 16; x++) {
        g.fillStyle = cols[(x + y * 3) % cols.length];
        g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14);
      }
    g.fillStyle = '#9aa8a8';
    g.globalCompositeOperation = 'destination-over';
    g.fillRect(0, 0, 256, 64);
    return c;
  }
}
function carouselDetail(car) {
  const E = endMats(),
    vc = std({ vertexColors: true, roughness: 0.35, metalness: 0.12 }),
    brassV = std({ vertexColors: true, roughness: 0.28, metalness: 0.85 });
  const A = {
    horses: [],
    horseData: [],
    poles: null,
    bulbs: null,
    neon: [],
    scallops: null,
    detail: {},
  };
  // horses: 8 on poles (two instanced meshes, 4 each), facing the direction of travel
  const hG = [horseGeo(0), horseGeo(1)],
    hm = hG.map((g, v) => {
      const im = new THREE.InstancedMesh(g, vc, 4);
      im.castShadow = true;
      im.userData.carouselHorse = v;
      car.add(im);
      A.horses.push(im);
      return im;
    });
  const pm = new THREE.InstancedMesh(poleGeo(), brassV, 8);
  pm.userData.carouselPole = true;
  car.add(pm);
  A.poles = pm;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    A.horseData.push({ a, r: 2.8, y0: 1.2 + (i % 2) * 0.5, v: i % 2, k: (i / 2) | 0, ph: i * 0.8 });
  }
  // canopy edge: rounding board with panels, neon tubes top + bottom, scalloped valance, 48 chasing bulbs
  const bt = T(attrCanvas('board'), true, true);
  const board = new THREE.Mesh(
    new THREE.CylinderGeometry(4.86, 4.86, 0.56, 48, 1, true),
    std({
      map: bt,
      emissive: 0xffffff,
      emissiveMap: bt,
      emissiveIntensity: 0.45,
      roughness: 0.5,
      side: THREE.DoubleSide,
    }),
  );
  bt.repeat.set(3, 1);
  board.position.y = 4.72;
  car.add(board);
  A.detail.board = board;
  const nP = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.0, 0.35, 1.3) }),
    nC = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.3, 1.7, 2.0) });
  for (const [y, m] of [
    [5.0, nP],
    [4.44, nC],
  ]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(4.89, 0.035, 6, 120), m);
    t.rotation.x = Math.PI / 2;
    t.position.y = y;
    t.userData.carouselNeon = true;
    car.add(t);
    A.neon.push(t);
  }
  A.neonBase = [nP.color.clone(), nC.color.clone()];
  A.neonMats = [nP, nC];
  const sc = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.43, 12, Math.PI, Math.PI),
    std({
      color: 0xffffff,
      roughness: 0.6,
      side: THREE.DoubleSide,
      emissive: 0x401030,
      emissiveIntensity: 0.4,
    }),
    36,
  );
  const o = new THREE.Object3D(),
    cA = new THREE.Color(0xff5ab8),
    cB = new THREE.Color(0xf4ecd8);
  for (let i = 0; i < 36; i++) {
    const a = ((i + 0.5) / 36) * 6.283;
    o.position.set(Math.cos(a) * 4.87, 4.44, Math.sin(a) * 4.87);
    o.rotation.set(0, Math.PI / 2 - a, 0);
    o.scale.set(1, 0.6, 1);
    o.updateMatrix();
    sc.setMatrixAt(i, o.matrix);
    sc.setColorAt(i, i % 2 ? cA : cB);
  }
  car.add(sc);
  A.scallops = sc;
  const bulbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.06, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    48,
  );
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 6.283;
    o.position.set(Math.cos(a) * 4.92, 4.93, Math.sin(a) * 4.92);
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(1);
    o.updateMatrix();
    bulbs.setMatrixAt(i, o.matrix);
    bulbs.setColorAt(i, new THREE.Color(1, 1, 1));
  }
  bulbs.userData.carouselBulbs = true;
  car.add(bulbs);
  A.bulbs = bulbs;
  // decorated centre column (mirror panels) + finial
  const ctx = T(attrCanvas('column'), true, true);
  ctx.repeat.set(4, 1);
  const col = new THREE.Mesh(
    new THREE.CylinderGeometry(0.74, 0.74, 3.5, 24, 1, true),
    std({
      map: ctx,
      emissive: 0xffffff,
      emissiveMap: ctx,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.4,
    }),
  );
  col.position.y = 2.35;
  car.add(col);
  A.detail.column = col;
  for (const y of [0.6, 4.1]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.05, 6, 32), nP);
    r.rotation.x = Math.PI / 2;
    r.position.y = y;
    car.add(r);
  }
  const gold = std({ color: 0xd8b048, metalness: 0.85, roughness: 0.3 });
  const fin = new THREE.Group();
  fin.position.y = 6.5;
  car.add(fin);
  A.detail.finial = fin;
  {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), gold);
    fin.add(b);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.6, 8), gold);
    sp.position.y = 0.45;
    fin.add(sp);
    const fl = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.28),
      std({ color: 0xff3fb4, side: THREE.DoubleSide, emissive: 0xff3fb4, emissiveIntensity: 0.5 }),
    );
    fl.position.set(0.27, 0.55, 0);
    fin.add(fl);
  }
  ATTR.car = A;
  updateCarousel(0);
  return A;
}
const _ao = new THREE.Object3D(),
  _ac = new THREE.Color();
function updateCarousel(time) {
  const A = ATTR.car;
  if (!A) return;
  for (const h of A.horseData) {
    const y = h.y0 + Math.sin(time * 1.6 + h.ph) * 0.16;
    _ao.position.set(Math.cos(h.a) * h.r, y, Math.sin(h.a) * h.r);
    _ao.rotation.set(0, Math.PI - h.a, 0);
    _ao.scale.setScalar(1);
    _ao.updateMatrix();
    A.horses[h.v].setMatrixAt(h.k, _ao.matrix);
    _ao.position.set(Math.cos(h.a) * h.r, 2.5, Math.sin(h.a) * h.r);
    _ao.rotation.set(0, 0, 0);
    _ao.updateMatrix();
    A.poles.setMatrixAt(A.horseData.indexOf(h), _ao.matrix);
  }
  for (const im of A.horses) im.instanceMatrix.needsUpdate = true;
  A.poles.instanceMatrix.needsUpdate = true;
  const step = Math.floor(time * 5),
    pw = typeof LIGHTS !== 'undefined' && LIGHTS.power != null ? LIGHTS.power : 1; // gentle chase: every 4th bulb lit bright, the rest glow
  for (let i = 0; i < 48; i++) {
    const lit = (i + step) % 4 === 0,
      pink = i % 2 === 0;
    const k = (lit ? 2.6 : 0.9) * pw;
    _ac.setRGB(pink ? 1.0 * k : 0.25 * k, pink ? 0.3 * k : 0.95 * k, pink ? 0.75 * k : 1.0 * k);
    A.bulbs.setColorAt(i, _ac);
  }
  A.bulbs.instanceColor.needsUpdate = true;
  const s = 0.85 + 0.15 * Math.sin(time * 1.3);
  A.neonMats[0].color.copy(A.neonBase[0]).multiplyScalar(s * pw);
  A.neonMats[1].color.copy(A.neonBase[1]).multiplyScalar((1.85 - s) * pw);
}
function fountainNeon(fx) {
  const F = { rings: [], lights: null, tile: null };
  const nP = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.0, 0.35, 1.3) }),
    nC = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.3, 1.7, 2.0) });
  for (const [R, tube, y, m, k] of [
    [3.56, 0.045, 0.72, nP, 'rim'],
    [3.63, 0.04, 0.07, nC, 'foot'],
    [1.215, 0.032, 2.47, nC, 'bowl'],
  ]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(R, tube, 6, k === 'bowl' ? 48 : 96), m);
    t.rotation.x = Math.PI / 2;
    t.position.set(fx, y, 0);
    t.userData.fountainNeon = k;
    t.userData.dynamic = true;
    scene.add(t);
    F.rings.push(t);
  }
  const tt = T(attrCanvas('tile'), true, true);
  tt.repeat.set(24, 1);
  const tile = new THREE.Mesh(
    new THREE.CylinderGeometry(3.452, 3.555, 0.36, 64, 1, true),
    std({
      map: tt,
      roughness: 0.25,
      metalness: 0.05,
      emissive: 0xffffff,
      emissiveMap: tt,
      emissiveIntensity: 0.12,
    }),
  );
  tile.position.set(fx, 0.38, 0);
  tile.userData.fountainTile = true;
  scene.add(tile);
  F.tile = tile;
  const L = new THREE.InstancedMesh(
    new THREE.CircleGeometry(0.16, 14),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    }),
    8,
  );
  const o = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + 0.2;
    o.position.set(fx + Math.cos(a) * 2.5, 0.575, Math.sin(a) * 2.5);
    o.rotation.set(-Math.PI / 2, 0, 0);
    o.updateMatrix();
    L.setMatrixAt(i, o.matrix);
    L.setColorAt(
      i,
      i % 2 ? new THREE.Color().setRGB(0.4, 1.6, 1.9) : new THREE.Color().setRGB(1.9, 0.4, 1.3),
    );
  }
  L.userData.fountainLights = true;
  L.userData.dynamic = true;
  L.computeBoundingSphere();
  scene.add(L);
  F.lights = L;
  F.mats = [nP, nC];
  F.base = [nP.color.clone(), nC.color.clone()];
  ATTR.fount = F;
  return F;
}
function updateFountainNeon(time) {
  const F = ATTR.fount;
  if (!F) return;
  const pw = typeof LIGHTS !== 'undefined' && LIGHTS.power != null ? LIGHTS.power : 1,
    s = 0.9 + 0.1 * Math.sin(time * 0.9);
  F.mats[0].color.copy(F.base[0]).multiplyScalar(s * pw);
  F.mats[1].color.copy(F.base[1]).multiplyScalar((1.9 - s) * pw);
}
