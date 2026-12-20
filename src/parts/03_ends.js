// ================= MALL ENDS =================
// West end (opposite the food court): STARLIGHT CINEMA 8 on level 3 over two anchor department stores (levels 1-2).
// East end (food court end): an anchor department store on every level. Each is a real walk-in room built
// behind the end-wall line (x < WX0 / x > WX1), so every walkway in front stays exactly as it was.
// Also: wing-end storefronts that fill the last blank wall runs, and a perimeter blank-wall audit (endsWallAudit).
const END_D = 8,
  END_HZ = 22;
const ENDS = {
  rooms: [],
  fronts: [],
  stores: [],
  filled: [],
  bulbs: null,
  theater: null,
  decor: [],
  colliders: [],
  glass: [],
};
const END_NAMES = {
  W: ['ASHFORD & KNOX', "HOLLINGSWORTH'S", 'STARLIGHT CINEMA 8'],
  E: ['CRESTWOOD & VALE', 'MAYFIELD & MARCH', "CHROMEDALE'S"],
};
// perimeter walls of every floor, split at the wing mouths
function endsWalls() {
  const walls = [];
  for (const sd of [1, -1]) {
    const gaps = WINGS.filter((w) => w.s === sd)
      .map((w) => [w.c - WHW, w.c + WHW])
      .sort((a, b) => a[0] - b[0]);
    let a = WX0;
    for (const [g0, g1] of gaps) {
      walls.push({ id: (sd > 0 ? 'N' : 'S') + ' spine wall', ax: 'z', at: sd * WZ, a0: a, a1: g0 });
      a = g1;
    }
    walls.push({ id: (sd > 0 ? 'N' : 'S') + ' spine wall', ax: 'z', at: sd * WZ, a0: a, a1: WX1 });
  }
  walls.push(
    { id: 'W end wall', ax: 'x', at: WX0, a0: -WZ, a1: WZ },
    { id: 'E end wall', ax: 'x', at: WX1, a0: -WZ, a1: WZ },
  );
  for (const w of WINGS) {
    const z0 = Math.min(w.s * WZ, w.s * WZ1),
      z1 = Math.max(w.s * WZ, w.s * WZ1);
    walls.push(
      { id: w.name + ' W side', ax: 'x', at: w.c - WHW, a0: z0, a1: z1 },
      { id: w.name + ' E side', ax: 'x', at: w.c + WHW, a0: z0, a1: z1 },
      { id: w.name + ' end', ax: 'z', at: w.s * WZ1, a0: w.c - WHW, a1: w.c + WHW },
    );
  }
  return walls;
}
// every perimeter wall run on every floor that has no storefront / anchor / stall frontage. thr = longest allowed blank run (m)
function endsWallAudit(thr = 9) {
  const walls = endsWalls(),
    runs = [],
    covers = [];
  for (const m of MAP_STORES) {
    const f = floorIdx(m.f);
    covers.push({ f, x0: m.x0, x1: m.x1, z0: m.z0, z1: m.z1, name: m.name });
  }
  for (const w of WINGS)
    for (let f = 0; f < 3; f++)
      covers.push({
        f,
        x0: w.c - WHW,
        x1: w.c + WHW,
        z0: w.s > 0 ? WZ1 : -WZ1 - 8,
        z1: w.s > 0 ? WZ1 + 8 : -WZ1,
        name: w.anchor,
      });
  for (const fr of ENDS.fronts) covers.push(fr);
  for (let f = 0; f < 3; f++)
    for (const w of walls) {
      const iv = [];
      for (const c of covers) {
        if (c.f !== f) continue;
        if (w.ax === 'z') {
          if (
            Math.min(Math.abs(c.z0 - w.at), Math.abs(c.z1 - w.at)) < 0.6 ||
            (c.z0 < w.at && c.z1 > w.at)
          )
            iv.push([Math.max(w.a0, c.x0), Math.min(w.a1, c.x1)]);
        } else if (
          Math.min(Math.abs(c.x0 - w.at), Math.abs(c.x1 - w.at)) < 0.6 ||
          (c.x0 < w.at && c.x1 > w.at)
        )
          iv.push([Math.max(w.a0, c.z0), Math.min(w.a1, c.z1)]);
      }
      iv.sort((a, b) => a[0] - b[0]);
      let p = w.a0;
      for (const [a, b] of iv) {
        if (b <= a) continue;
        if (a > p + 0.01)
          runs.push({
            wall: w.id,
            f,
            a0: +p.toFixed(1),
            a1: +a.toFixed(1),
            len: +(a - p).toFixed(1),
          });
        p = Math.max(p, b);
      }
      if (w.a1 > p + 0.01)
        runs.push({
          wall: w.id,
          f,
          a0: +p.toFixed(1),
          a1: +w.a1.toFixed(1),
          len: +(w.a1 - p).toFixed(1),
        });
    }
  const big = runs.filter((r) => r.len > thr);
  return {
    thr,
    walls: walls.length,
    runs,
    big,
    maxRun: runs.reduce((m, r) => Math.max(m, r.len), 0),
  };
}
// ---------- shared materials / canvases (drawn once; no Math.random so the level RNG sequence is not consumed) ----------
let END_MATS = null,
  END_SEED = 9137;
const erand = () => (END_SEED = (END_SEED * 1664525 + 1013904223) >>> 0) / 4294967296;
const ENEON = {
  PINK: '#ff3fb4',
  CYAN: '#3ff0ff',
  YEL: '#ffd84a',
  PUR: '#a66bff',
  GRN: '#6dff8a',
  ORA: '#ff8a3a',
};
function eNoise(g, w, h, amt) {
  const d = g.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    const n = (erand() - 0.5) * amt;
    d.data[i] += n;
    d.data[i + 1] += n;
    d.data[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
}
function eGlowText(g, txt, x, y, size, col, font, maxW = 0, blur = 24, align = 'center') {
  g.save();
  g.font = `900 ${size}px ${font}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  const w = g.measureText(txt).width;
  g.translate(x, y);
  if (maxW && w > maxW) g.scale(maxW / w, 1);
  g.shadowColor = col;
  g.shadowBlur = blur;
  g.fillStyle = col;
  g.fillText(txt, 0, 0);
  g.shadowBlur = blur / 3;
  g.fillText(txt, 0, 0);
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,.55)';
  g.fillText(txt, 0, 0);
  g.restore();
}
function eGrid(g, W, H, step = 48, a = 0.16) {
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0418');
  bg.addColorStop(1, '#140826');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = `rgba(120,60,200,${a})`;
  g.lineWidth = 2;
  for (let x = 0; x <= W; x += step) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 0; y <= H; y += step) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
}
function eFrame(g, x, y, w, h, col, lw, blur = 16) {
  g.save();
  g.shadowColor = col;
  g.shadowBlur = blur;
  g.strokeStyle = col;
  g.lineWidth = lw;
  g.strokeRect(x, y, w, h);
  g.restore();
}
const emat = (c, ei = 1.2, rep = false, extra = {}) => {
  const t = T(c, true, rep);
  return std(
    Object.assign(
      { map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: ei, roughness: 0.55 },
      extra,
    ),
  );
};
function endMats() {
  if (END_MATS) return END_MATS;
  const SANS = '"Arial Black", "Helvetica Neue", Helvetica, Arial, sans-serif',
    ORB = '"Orbitron", "Arial Black", Arial, sans-serif';
  const nb = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(r, g, b) });
  const E = { SANS, ORB };
  // facade panelling: dark kiosk purple, faint grid (one 256 canvas, tiled every 4 m)
  {
    const [c, g] = mkc(256, 256);
    eGrid(g, 256, 256, 64, 0.22);
    g.fillStyle = 'rgba(255,63,180,.10)';
    g.fillRect(0, 124, 256, 8);
    eNoise(g, 256, 256, 6);
    E.facade = emat(c, 0.42, true, { metalness: 0.2 });
    E.facadeIn = std({ map: E.facade.map, roughness: 0.6, color: 0x9a8ab0 });
  }
  // neon trim tubes (unlit, bloom)
  E.nPink = nb(2.0, 0.35, 1.3);
  E.nCyan = nb(0.3, 1.7, 2.0);
  E.nYel = nb(2.0, 1.6, 0.4);
  E.nPur = nb(1.2, 0.6, 2.0);
  E.nGrn = nb(0.5, 2.0, 0.8);
  E.neons = [E.nPink, E.nCyan, E.nYel, E.nPur, E.nGrn];
  // store interior wall: pastel wall + shelving with folded stock + department labels (shared, tinted per store)
  {
    const W = 1024,
      H = 320,
      [c, g] = mkc(W, H);
    g.fillStyle = '#e9e2ea';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#d8cfe0';
    g.fillRect(0, 250, W, 70);
    const deps = ["WOMEN'S", "MEN'S", 'JUNIORS', 'HOME'];
    const cols = [
      '#ff7ab8',
      '#5ad8ff',
      '#ffe066',
      '#b08cff',
      '#7dffa0',
      '#ff9c5a',
      '#f4f4f4',
      '#2a2a3a',
    ];
    for (let b = 0; b < 4; b++) {
      const x0 = 16 + b * 252;
      g.fillStyle = '#3a3044';
      g.fillRect(x0, 70, 236, 170);
      for (let s = 0; s < 3; s++) {
        const y = 110 + s * 46;
        g.fillStyle = '#9a96a0';
        g.fillRect(x0 + 6, y + 30, 224, 5);
        for (let k = 0; k < 9; k++) {
          g.fillStyle = cols[(b * 3 + s * 2 + k) % cols.length];
          const hh = 18 + ((k * 7 + s * 3 + b) % 3) * 4;
          g.fillRect(x0 + 10 + k * 24, y + 30 - hh, 20, hh);
        }
      }
      g.save();
      g.font = `900 30px ${ORB}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = ENEON.PINK;
      g.shadowBlur = 14;
      g.fillStyle = ['#ff3fb4', '#2aa8d8', '#c08a00', '#7a4ad8'][b];
      g.fillText(deps[b], x0 + 118, 40);
      g.restore();
    }
    eNoise(g, W, H, 8);
    const t = T(c, true, true);
    E.storeWallTex = t;
    E.storeWall = [0xffffff, 0xffe4f0, 0xe0f4ff, 0xfff2d8, 0xece0ff].map((col) =>
      std({
        map: t,
        color: col,
        roughness: 0.7,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.18,
      }),
    );
  }
  // window backdrop: neon sunset over a perspective grid (shared)
  {
    const W = 512,
      H = 256,
      [c, g] = mkc(W, H);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#1a0638');
    sky.addColorStop(0.55, '#7a1a78');
    sky.addColorStop(1, '#ff5aa8');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    const sg = g.createLinearGradient(0, 40, 0, 170);
    sg.addColorStop(0, '#ffe66a');
    sg.addColorStop(1, '#ff4a9a');
    g.fillStyle = sg;
    g.beginPath();
    g.arc(W / 2, 150, 82, Math.PI, 0);
    g.fill();
    g.fillStyle = '#1a0638';
    for (let i = 0; i < 6; i++) g.fillRect(W / 2 - 90, 92 + i * 11, 180, 2 + i);
    g.fillStyle = '#12052a';
    g.fillRect(0, 150, W, H - 150);
    g.strokeStyle = '#3ff0ff';
    g.lineWidth = 2;
    g.shadowColor = '#3ff0ff';
    g.shadowBlur = 8;
    for (let i = -10; i <= 10; i++) {
      g.beginPath();
      g.moveTo(W / 2 + i * 12, 150);
      g.lineTo(W / 2 + i * 80, H);
      g.stroke();
    }
    for (let k = 0; k < 6; k++) {
      const y = 150 + Math.pow(k / 6, 1.8) * 106;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    E.backdrop = emat(c, 0.75);
  }
  // shared interior bits
  E.white = std({ color: 0xf2f0f4, roughness: 0.3, metalness: 0.05 });
  E.chrome = std({ color: 0xc8ccd4, roughness: 0.25, metalness: 0.9 });
  E.tableTop = std({ color: 0xf4eef6, roughness: 0.35 });
  E.tableBase = std({ color: 0x2a1e3a, roughness: 0.5, metalness: 0.3 });
  E.pedestal = std({
    color: 0x2b1640,
    roughness: 0.4,
    metalness: 0.2,
    emissive: 0x3a0a4a,
    emissiveIntensity: 0.5,
  });
  E.counter = std({ color: 0x241634, roughness: 0.5, metalness: 0.3 });
  E.lightPanel = nb(2.1, 2.05, 1.95);
  // chasing marquee bulbs: 4 bulbs per 1 m tile, one lit step moves along (texture offset in updateEnds)
  {
    const [c, g] = mkc(128, 32);
    g.fillStyle = '#1a0c06';
    g.fillRect(0, 0, 128, 32);
    for (let i = 0; i < 4; i++) {
      const x = 16 + i * 32,
        lit = i === 0;
      const gr = g.createRadialGradient(x, 16, 1, x, 16, lit ? 15 : 10);
      gr.addColorStop(0, lit ? '#fffbe6' : '#ffd890');
      gr.addColorStop(0.45, lit ? '#ffd84a' : '#a8701c');
      gr.addColorStop(1, 'rgba(60,30,0,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, 16, 15, 0, 7);
      g.fill();
    }
    const t = T(c, true, true);
    E.bulbTex = t;
    E.bulbs = new THREE.MeshBasicMaterial({
      map: t,
      color: new THREE.Color().setRGB(1.7, 1.55, 1.3),
    });
  }
  END_MATS = E;
  return E;
}
// big neon storefront sign (one canvas per sign): dark kiosk panel, neon frame, glowing lettering
function endSign(text, col, col2, w, h, sub) {
  const E = endMats(),
    CW = 1024,
    CH = Math.round((1024 * h) / w),
    [c, g] = mkc(CW, CH);
  eGrid(g, CW, CH, 32, 0.14);
  eFrame(g, 8, 8, CW - 16, CH - 16, col2, 5, 12);
  eGlowText(
    g,
    text,
    CW / 2,
    CH * (sub ? 0.42 : 0.53),
    Math.round(CH * (sub ? 0.5 : 0.62)),
    col,
    E.SANS,
    CW - 70,
    26,
  );
  if (sub) eGlowText(g, sub, CW / 2, CH * 0.8, Math.round(CH * 0.2), col2, E.ORB, CW - 200, 10);
  return emat(c, 1.5);
}
// ---------- decor geometry: merged vertex-coloured parts, drawn as InstancedMeshes (not shootable, not targetable) ----------
function eMerge(parts) {
  let n = 0;
  const gs = parts.map((p) => {
    const g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
    g.applyMatrix4(p.m);
    n += g.attributes.position.count;
    return [g, new THREE.Color(p.c)];
  });
  const pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    col = new Float32Array(n * 3);
  let o = 0;
  for (const [g, c] of gs) {
    const k = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < k; i++) {
      col[(o + i) * 3] = c.r;
      col[(o + i) * 3 + 1] = c.g;
      col[(o + i) * 3 + 2] = c.b;
    }
    o += k;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
const eV = (a) => new THREE.Vector3(a[0], a[1], a[2]);
function ePart(out, g, c, p, rot, s) {
  out.push({
    g,
    c,
    m: new THREE.Matrix4().compose(
      eV(p),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))),
      eV(s || [1, 1, 1]),
    ),
  });
}
function eLimb(out, a, b, r, c) {
  const A = eV(a),
    B = eV(b),
    d = B.clone().sub(A),
    L = d.length();
  out.push({
    g: new THREE.CylinderGeometry(r * 0.85, r, L, 8, 1),
    c,
    m: new THREE.Matrix4().compose(
      A.clone().add(B).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
      new THREE.Vector3(1, 1, 1),
    ),
  });
  ePart(out, new THREE.SphereGeometry(r * 1.02, 8, 6), c, b);
}
// Display figures: glossy white, faceless egg heads, on a chrome base + support rod, in neon outfits and fashion poses
// (hand on hip / mid-stride / hand to chin) or a headless dress form - nothing like the beige T-posed enemy mannequins.
function eFigureGeo(pose) {
  const P = [],
    WH = 0xf4f2f6,
    BASE = 0x26222e,
    CHR = 0xb8bcc8;
  ePart(P, new THREE.CylinderGeometry(0.3, 0.33, 0.04, 20), BASE, [0, 0.02, 0]);
  const outfits = [
      [0xff4fb8, 0x2ad0ff],
      [0xffd84a, 0x7a4ad8],
      [0x3ff0ff, 0xff3fb4],
      [0xa66bff, 0xa66bff],
    ],
    [top, bot] = outfits[pose];
  if (pose === 3) {
    // dress form: torso on a pole + chrome tripod, knob neck, no head or limbs
    eLimb(P, [0, 0.04, 0], [0, 0.95, 0], 0.022, CHR);
    for (let k = 0; k < 3; k++) {
      const a = k * 2.094;
      eLimb(P, [0, 0.3, 0], [Math.cos(a) * 0.26, 0.04, Math.sin(a) * 0.26], 0.015, CHR);
    }
    ePart(
      P,
      new THREE.CylinderGeometry(0.19, 0.15, 0.58, 16),
      top,
      [0, 1.22, 0],
      null,
      [1, 1, 0.72],
    );
    ePart(
      P,
      new THREE.SphereGeometry(0.19, 14, 8, 0, 6.29, 0, 1.6),
      top,
      [0, 1.5, 0],
      null,
      [1, 0.45, 0.72],
    );
    ePart(
      P,
      new THREE.CylinderGeometry(0.16, 0.2, 0.18, 16),
      top,
      [0, 0.89, 0],
      null,
      [1, 1, 0.75],
    );
    ePart(P, new THREE.CylinderGeometry(0.05, 0.05, 0.1, 10), WH, [0, 1.6, 0]);
    ePart(P, new THREE.SphereGeometry(0.055, 10, 6), CHR, [0, 1.67, 0]);
    // a neon sash
    ePart(
      P,
      new THREE.TorusGeometry(0.17, 0.018, 6, 20),
      0x3ff0ff,
      [0, 1.22, 0],
      [1.2, 0, 0.5],
      [1, 0.75, 1],
    );
    return eMerge(P);
  }
  eLimb(P, [0, 0.04, -0.15], [0, 0.88, -0.1], 0.016, CHR); // support rod
  const J = [
    {
      L: [
        [-0.09, 0.92, 0],
        [-0.11, 0.5, 0.03],
        [-0.13, 0.08, 0.02],
      ],
      R: [
        [0.09, 0.92, 0],
        [0.17, 0.5, 0],
        [0.25, 0.08, 0],
      ],
      aL: [
        [-0.2, 1.41, 0],
        [-0.4, 1.18, -0.03],
        [-0.17, 0.98, 0.05],
      ],
      aR: [
        [0.2, 1.41, 0],
        [0.36, 1.66, 0.02],
        [0.4, 1.94, 0.06],
      ],
      tw: 0.12,
    },
    {
      L: [
        [-0.09, 0.92, 0],
        [-0.09, 0.5, 0.17],
        [-0.09, 0.08, 0.3],
      ],
      R: [
        [0.09, 0.92, 0],
        [0.1, 0.5, -0.1],
        [0.12, 0.11, -0.3],
      ],
      aL: [
        [-0.2, 1.41, 0],
        [-0.25, 1.15, -0.15],
        [-0.24, 0.92, -0.25],
      ],
      aR: [
        [0.2, 1.41, 0],
        [0.25, 1.16, 0.16],
        [0.21, 0.96, 0.32],
      ],
      tw: -0.2,
    },
    {
      L: [
        [-0.07, 0.92, 0],
        [-0.05, 0.5, 0.04],
        [0.03, 0.08, 0.06],
      ],
      R: [
        [0.08, 0.92, 0],
        [0.1, 0.5, 0],
        [0.11, 0.08, 0],
      ],
      aL: [
        [-0.2, 1.41, 0],
        [-0.2, 1.16, 0.13],
        [0.12, 1.2, 0.16],
      ],
      aR: [
        [0.2, 1.41, 0],
        [0.27, 1.17, 0.15],
        [0.07, 1.53, 0.15],
      ],
      tw: 0.05,
    },
  ][pose];
  const legC = pose === 2 ? WH : bot;
  for (const lg of [J.L, J.R]) {
    eLimb(P, lg[0], lg[1], 0.068, legC);
    eLimb(P, lg[1], lg[2], 0.052, legC);
    ePart(P, new THREE.BoxGeometry(0.09, 0.06, 0.22), 0x1a1424, [lg[2][0], 0.06, lg[2][2] + 0.05]);
  }
  if (pose === 2) ePart(P, new THREE.CylinderGeometry(0.15, 0.3, 0.46, 16), bot, [0, 0.72, 0]);
  else ePart(P, new THREE.SphereGeometry(0.15, 12, 8), bot, [0, 0.95, 0], null, [1, 0.7, 0.75]);
  ePart(
    P,
    new THREE.CylinderGeometry(0.17, 0.13, 0.5, 14),
    top,
    [0, 1.18, 0],
    [0, J.tw, 0],
    [1, 1, 0.7],
  );
  for (const ar of [J.aL, J.aR]) {
    ePart(P, new THREE.SphereGeometry(0.075, 10, 6), top, ar[0]);
    eLimb(P, ar[0], ar[1], 0.046, top);
    eLimb(P, ar[1], ar[2], 0.038, WH);
  }
  ePart(P, new THREE.CylinderGeometry(0.045, 0.05, 0.12, 10), WH, [0, 1.48, 0]);
  ePart(
    P,
    new THREE.SphereGeometry(0.105, 16, 12),
    WH,
    [0, 1.63, 0.01],
    [0.1 * (pose - 1), 0, 0],
    [0.85, 1.18, 0.95],
  );
  if (pose === 2) {
    ePart(P, new THREE.CylinderGeometry(0.2, 0.2, 0.015, 20), 0x2a1e3a, [0, 1.735, 0]);
    ePart(P, new THREE.CylinderGeometry(0.1, 0.11, 0.11, 16), 0x2a1e3a, [0, 1.79, 0]);
    ePart(P, new THREE.CylinderGeometry(0.112, 0.112, 0.03, 16), 0xff3fb4, [0, 1.755, 0]);
  }
  if (pose === 0) ePart(P, new THREE.BoxGeometry(0.2, 0.035, 0.03), 0x101018, [0, 1.65, 0.1]); // shades
  return eMerge(P);
}
// clothing racks / folded stacks
function eRackGeo(kind) {
  const P = [],
    CHR = 0xb8bcc8,
    cols = [
      0xff6fb8, 0x4fd8ff, 0xffe066, 0xb08cff, 0x7dffa0, 0xff9c5a, 0xf4f4f4, 0x2a2a3a, 0xff3f6a,
      0x3a8cff,
    ];
  if (kind === 'round') {
    ePart(P, new THREE.CylinderGeometry(0.42, 0.45, 0.04, 18), 0x2a2432, [0, 0.02, 0]);
    eLimb(P, [0, 0.04, 0], [0, 1.32, 0], 0.025, CHR);
    ePart(P, new THREE.TorusGeometry(0.56, 0.018, 6, 28), CHR, [0, 1.32, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      ePart(
        P,
        new THREE.BoxGeometry(0.05, 0.72, 0.34),
        cols[i % cols.length],
        [Math.cos(a) * 0.56, 0.92, Math.sin(a) * 0.56],
        [0, -a, 0],
      );
    }
  } else if (kind === 'line') {
    for (const z of [-1.25, 1.25]) {
      eLimb(P, [0, 0.03, z], [0, 1.45, z], 0.022, CHR);
      ePart(P, new THREE.BoxGeometry(0.5, 0.03, 0.05), 0x2a2432, [0, 0.015, z]);
    }
    eLimb(P, [0, 1.42, -1.27], [0, 1.42, 1.27], 0.016, CHR);
    for (let i = 0; i < 14; i++)
      ePart(
        P,
        new THREE.BoxGeometry(0.4, 0.8, 0.05),
        cols[(i * 3) % cols.length],
        [0, 1.0, -1.1 + i * 0.17],
        [0, 0, ((i % 3) - 1) * 0.03],
      );
  } else {
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 4; k++)
        ePart(P, new THREE.BoxGeometry(0.42, 0.06, 0.4), cols[(i * 5 + k * 3) % cols.length], [
          0,
          0.03 + k * 0.065,
          -0.9 + i * 0.6,
        ]);
  }
  return eMerge(P);
}
// ---------- theater canvases ----------
const CINEMA_TITLES = [
  'CHROME HORIZON',
  'GALAXY ROLLERS',
  'VELVET THUNDER',
  'THE SYNTHWAVE KID',
  'NEON TIDE',
  'ROBO-PROM 2',
  'CAPTAIN CASSETTE',
  'LASERBEAM LAGOON',
];
function cinemaMats() {
  const E = endMats();
  if (E.cin) return E.cin;
  const C = {};
  const SANS = E.SANS,
    ORB = E.ORB;
  // marquee name band
  {
    const [c, g] = mkc(2048, 60);
    eGrid(g, 2048, 60, 30, 0.12);
    eFrame(g, 4, 4, 2040, 52, ENEON.CYAN, 3, 8);
    eGlowText(g, '\u2605  STARLIGHT CINEMA 8  \u2605', 1024, 32, 46, ENEON.PINK, SANS, 1900, 18);
    C.name = emat(c, 1.6);
  }
  // NOW SHOWING letter board: backlit white board, black changeable letters, red header block
  {
    const W = 2048,
      H = 72,
      [c, g] = mkc(W, H);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#fffdf2');
    bg.addColorStop(1, '#efe8d4');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(0,0,0,.10)';
    g.lineWidth = 2;
    for (const y of [3, 36, 69]) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
    }
    g.fillStyle = '#c81e3a';
    g.fillRect(0, 0, 230, H);
    g.fillStyle = '#fff';
    g.font = `900 26px ${SANS}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('NOW', 115, 20);
    g.fillText('SHOWING', 115, 52);
    g.fillStyle = '#141018';
    g.font = `900 28px ${SANS}`;
    g.textAlign = 'left';
    const row = (list, y) => {
      const txt = list.map((t, i) => i + (y > 36 ? 5 : 1) + ' ' + t).join('   \u2022   ');
      const w = g.measureText(txt).width,
        k = Math.min(1, (W - 290) / w);
      g.save();
      g.translate(262, y);
      g.scale(k, 1);
      g.fillText(txt, 0, 0);
      g.restore();
    };
    row(CINEMA_TITLES.slice(0, 4), 19);
    row(CINEMA_TITLES.slice(4), 53);
    C.board = emat(c, 1.0);
  }
  // poster atlas: 4 invented one-sheets on one canvas, cut with texture clones (shared image)
  {
    const PW = 256,
      PH = 384,
      [c, g] = mkc(PW * 4, PH);
    const looks = [
      ['#1a0640', '#ff3fb4', '#ffd84a', 'sun'],
      ['#041a3a', '#3ff0ff', '#ff3fb4', 'wheels'],
      ['#2a0418', '#ff5a5a', '#ffd84a', 'bolt'],
      ['#0a0a24', '#a66bff', '#3ff0ff', 'grid'],
    ];
    looks.forEach(([bgc, a, b, art], i) => {
      const x0 = i * PW;
      const gr = g.createLinearGradient(0, 0, 0, PH);
      gr.addColorStop(0, bgc);
      gr.addColorStop(1, '#000');
      g.fillStyle = gr;
      g.fillRect(x0, 0, PW, PH);
      g.save();
      g.beginPath();
      g.rect(x0, 0, PW, PH);
      g.clip();
      g.shadowColor = a;
      g.shadowBlur = 18;
      if (art === 'sun') {
        g.fillStyle = b;
        g.beginPath();
        g.arc(x0 + 128, 170, 70, 0, 7);
        g.fill();
        g.fillStyle = bgc;
        for (let k = 0; k < 6; k++) g.fillRect(x0 + 50, 160 + k * 12, 160, 3 + k);
        g.strokeStyle = a;
        g.lineWidth = 3;
        for (let k = -6; k <= 6; k++) {
          g.beginPath();
          g.moveTo(x0 + 128 + k * 6, 240);
          g.lineTo(x0 + 128 + k * 40, 300);
          g.stroke();
        }
      }
      if (art === 'wheels') {
        g.strokeStyle = a;
        g.lineWidth = 8;
        for (const [cx, cy, r] of [
          [92, 170, 46],
          [170, 200, 34],
          [120, 250, 22],
        ]) {
          g.beginPath();
          g.arc(x0 + cx, cy, r, 0, 7);
          g.stroke();
        }
        g.fillStyle = b;
        for (let k = 0; k < 40; k++) g.fillRect(x0 + ((k * 53) % 250), (k * 97) % 300, 3, 3);
      }
      if (art === 'bolt') {
        g.fillStyle = b;
        g.beginPath();
        g.moveTo(x0 + 150, 90);
        g.lineTo(x0 + 90, 200);
        g.lineTo(x0 + 130, 200);
        g.lineTo(x0 + 100, 300);
        g.lineTo(x0 + 175, 170);
        g.lineTo(x0 + 135, 170);
        g.closePath();
        g.fill();
      }
      if (art === 'grid') {
        g.strokeStyle = a;
        g.lineWidth = 2;
        for (let k = 0; k < 9; k++) {
          const y = 200 + k * k * 2.2;
          g.beginPath();
          g.moveTo(x0, y);
          g.lineTo(x0 + PW, y);
          g.stroke();
        }
        for (let k = -8; k <= 8; k++) {
          g.beginPath();
          g.moveTo(x0 + 128 + k * 4, 200);
          g.lineTo(x0 + 128 + k * 34, PH);
          g.stroke();
        }
        g.fillStyle = b;
        g.beginPath();
        g.moveTo(x0 + 128, 80);
        g.lineTo(x0 + 190, 190);
        g.lineTo(x0 + 66, 190);
        g.closePath();
        g.fill();
      }
      g.restore();
      eGlowText(g, CINEMA_TITLES[i], x0 + 128, 44, 30, a, SANS, PW - 24, 14);
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.font = `700 13px ${ORB}`;
      g.textAlign = 'center';
      g.fillText(i % 2 ? 'NOW PLAYING' : 'THIS SUMMER', x0 + 128, 330);
      g.font = `600 9px ${ORB}`;
      g.fillStyle = 'rgba(255,255,255,.45)';
      g.fillText('A STARLIGHT PICTURES RELEASE  \u00b7  IN STEREO', x0 + 128, 352);
      g.strokeStyle = 'rgba(255,255,255,.6)';
      g.lineWidth = 2;
      g.strokeRect(x0 + 112, 362, 32, 16);
      g.font = `800 11px ${ORB}`;
      g.fillText('PG', x0 + 128, 371);
    });
    const t = T(c, true, false);
    C.posters = [0, 1, 2, 3].map((i) => {
      const tt = t.clone();
      tt.repeat.set(0.25, 1);
      tt.offset.set(i * 0.25, 0);
      tt.needsUpdate = true;
      return std({
        map: tt,
        emissive: 0xffffff,
        emissiveMap: tt,
        emissiveIntensity: 1.1,
        roughness: 0.4,
      });
    });
  }
  // lobby carpet (80s confetti on deep purple)
  {
    const [c, g] = mkc(256, 256);
    g.fillStyle = '#1c0a30';
    g.fillRect(0, 0, 256, 256);
    const cols = ['#ff3fb4', '#3ff0ff', '#ffd84a', '#a66bff'];
    for (let i = 0; i < 46; i++) {
      const x = erand() * 256,
        y = erand() * 256,
        k = i % 4;
      g.fillStyle = cols[k];
      g.strokeStyle = cols[(k + 1) % 4];
      g.lineWidth = 3;
      g.globalAlpha = 0.75;
      if (i % 3 === 0) {
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 14, y + 4);
        g.lineTo(x + 4, y + 15);
        g.closePath();
        g.fill();
      } else if (i % 3 === 1) {
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + 10, y - 10, x + 20, y);
        g.quadraticCurveTo(x + 30, y + 10, x + 40, y);
        g.stroke();
      } else {
        g.beginPath();
        g.arc(x, y, 4, 0, 7);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    {
      const t = T(c, true, true);
      C.carpet = std({
        map: t,
        roughness: 1,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.22,
      });
    }
  }
  // concession counter front, menu board, auditorium door, screen numbers, ticket price board
  {
    const [c, g] = mkc(1024, 96);
    eGrid(g, 1024, 96, 24, 0.12);
    for (let i = 0; i < 12; i++) {
      const x = 20 + i * 84;
      g.fillStyle = ['#ff3fb4', '#ffd84a', '#3ff0ff', '#ff8a3a', '#6dff8a', '#a66bff'][i % 6];
      g.fillRect(x, 26, 64, 46);
      g.fillStyle = 'rgba(255,255,255,.7)';
      g.fillRect(x + 6, 32, 52, 8);
    }
    eFrame(g, 4, 4, 1016, 88, ENEON.PINK, 4, 10);
    C.counterFront = emat(c, 0.8);
  }
  {
    const [c, g] = mkc(1024, 160);
    eGrid(g, 1024, 160, 32, 0.12);
    eFrame(g, 6, 6, 1012, 148, ENEON.CYAN, 4, 10);
    eGlowText(g, 'REFRESHMENTS', 512, 34, 34, ENEON.PINK, SANS, 600, 14);
    const items = [
      ['POPCORN', 'SM .75  LG 1.25'],
      ['SODA', 'SM .60  LG .95'],
      ['CANDY', '.65'],
      ['HOT DOG', '1.10'],
      ['NACHOS', '1.35'],
      ['ICEE', '.85'],
    ];
    g.font = `800 22px ${ORB}`;
    g.textBaseline = 'middle';
    items.forEach(([a, p], i) => {
      const x = 40 + (i % 3) * 330,
        y = 86 + ((i / 3) | 0) * 40;
      g.fillStyle = ENEON.YEL;
      g.textAlign = 'left';
      g.fillText(a, x, y);
      g.fillStyle = '#f6eeff';
      g.textAlign = 'right';
      g.fillText(p, x + 300, y);
    });
    C.menu = emat(c, 1.1);
  }
  {
    const [c, g] = mkc(256, 256);
    g.fillStyle = '#3a0a12';
    g.fillRect(0, 0, 256, 256);
    for (const x0 of [8, 132]) {
      g.fillStyle = '#7a1424';
      g.fillRect(x0, 8, 116, 248);
      g.strokeStyle = 'rgba(0,0,0,.35)';
      g.lineWidth = 2;
      for (let k = -10; k < 20; k++) {
        g.beginPath();
        g.moveTo(x0, 8 + k * 22);
        g.lineTo(x0 + 116, 8 + k * 22 + 116);
        g.stroke();
        g.beginPath();
        g.moveTo(x0 + 116, 8 + k * 22);
        g.lineTo(x0, 8 + k * 22 + 116);
        g.stroke();
      }
      g.fillStyle = '#d8c070';
      for (let k = 0; k < 12; k++)
        for (let j = 0; j < 4; j++) {
          g.beginPath();
          g.arc(x0 + 14 + j * 29, 20 + k * 22, 2, 0, 7);
          g.fill();
        }
      g.fillStyle = '#c8ccd4';
      g.fillRect(x0 + 14, 128, 88, 8);
      g.fillStyle = '#1a1020';
      g.beginPath();
      g.arc(x0 + 58, 66, 16, 0, 7);
      g.fill();
      g.strokeStyle = '#c8ccd4';
      g.lineWidth = 4;
      g.stroke();
    }
    {
      const t = T(c, true, false);
      C.door = std({
        map: t,
        roughness: 0.7,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: 0.45,
      });
    }
  }
  {
    const [c, g] = mkc(1024, 128);
    for (let i = 0; i < 8; i++) {
      const x0 = i * 128;
      g.save();
      g.translate(x0, 0);
      eGrid(g, 128, 128, 32, 0.1);
      eFrame(g, 6, 6, 116, 116, ENEON.CYAN, 3, 8);
      g.restore();
      eGlowText(g, String(i + 1), x0 + 64, 68, 84, ENEON.PINK, SANS, 0, 18);
    }
    const t = T(c, true, false);
    C.nums = [...Array(8)].map((_, i) => {
      const tt = t.clone();
      tt.repeat.set(1 / 8, 1);
      tt.offset.set(i / 8, 0);
      tt.needsUpdate = true;
      return std({ map: tt, emissive: 0xffffff, emissiveMap: tt, emissiveIntensity: 1.4 });
    });
  }
  {
    const [c, g] = mkc(512, 256);
    eGrid(g, 512, 256, 32, 0.12);
    eFrame(g, 6, 6, 500, 244, ENEON.YEL, 4, 10);
    eGlowText(g, 'ADMISSION', 256, 44, 40, ENEON.CYAN, SANS, 440, 14);
    g.font = `800 30px ${ORB}`;
    g.textBaseline = 'middle';
    [
      ['ADULTS', '3.50'],
      ['CHILDREN', '2.00'],
      ['MATINEE', '2.00'],
      ['MIDNIGHT', '2.50'],
    ].forEach(([a, p], i) => {
      const y = 100 + i * 38;
      g.fillStyle = '#f6eeff';
      g.textAlign = 'left';
      g.fillText(a, 50, y);
      g.fillStyle = ENEON.YEL;
      g.textAlign = 'right';
      g.fillText(p, 462, y);
    });
    C.prices = emat(c, 1.1);
  }
  {
    const [c, g] = mkc(512, 128);
    eGrid(g, 512, 128, 32, 0.1);
    eFrame(g, 6, 6, 500, 116, ENEON.PINK, 4, 10);
    eGlowText(g, 'TICKETS', 256, 66, 74, ENEON.YEL, SANS, 460, 20);
    C.tickets = emat(c, 1.5);
  }
  {
    const [c, g] = mkc(512, 192);
    eGrid(g, 512, 192, 32, 0.1);
    eFrame(g, 6, 6, 500, 180, ENEON.YEL, 4, 10);
    eGlowText(g, 'MIDNIGHT', 256, 56, 56, ENEON.PINK, SANS, 470, 18);
    eGlowText(g, 'MADNESS SALE', 256, 116, 44, ENEON.CYAN, SANS, 470, 16);
    g.fillStyle = '#fff';
    g.font = `800 22px ${ORB}`;
    g.textAlign = 'center';
    g.fillText('FRI & SAT \u00b7 UP TO 40% OFF', 256, 164);
    C.sale = emat(c, 1.0);
  }
  E.cin = C;
  return C;
}
// ---------- the end rooms ----------
function eDeco(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.userData.st = 1;
  scene.add(m);
  return m;
} // centred, not solid, not shootable
const END_SIGN_COLS = [
  [ENEON.PINK, ENEON.CYAN, 'FASHIONS \u00b7 HOME \u00b7 GIFTS'],
  [ENEON.CYAN, ENEON.PINK, 'DEPARTMENT STORE'],
  null,
  [ENEON.YEL, ENEON.PUR, 'FINE FASHIONS SINCE 1958'],
  [ENEON.GRN, ENEON.PINK, 'DEPARTMENT STORE'],
  [ENEON.PUR, ENEON.YEL, 'STYLE \u00b7 HOME \u00b7 ELECTRONICS'],
];
function endRoom(sd, fl, inst) {
  const E = endMats(),
    X = sd === 'W' ? WX0 : WX1,
    o = sd === 'W' ? -1 : 1,
    ryM = (-o * Math.PI) / 2,
    ryIn = (o * Math.PI) / 2;
  const y0 = FLOORS[fl],
    top = fl < 2 ? FLOORS[fl + 1] : CEIL,
    inner = fl < 2 ? FLOORS[fl + 1] - SLAB : CEIL,
    hY = y0 + 3.2,
    topS = fl === 2 ? CEIL + 2 : top;
  const xo = (d) => X + o * d,
    xa = Math.min(X, xo(END_D)),
    xb = Math.max(X, xo(END_D)),
    xc = (xa + xb) / 2,
    mn = (a, b) => Math.min(a, b),
    mx = (a, b) => Math.max(a, b);
  const theater = sd === 'W' && fl === 2,
    name = END_NAMES[sd][fl],
    si = (sd === 'W' ? 0 : 3) + fl,
    neon = E.neons[si % 5],
    neon2 = E.neons[(si + 1) % 5];
  // floor / ceiling (upper rooms: a real slab, so maps + nav see it)
  if (fl > 0) slab(xa, xb, -END_HZ, END_HZ, y0, true); // underside is the tiled ceiling of the room below
  else
    planeAt(
      END_D,
      2 * END_HZ,
      M.floorW,
      xc,
      0.01,
      0,
      0,
      -Math.PI / 2,
      true,
      END_D / 4.8,
      (2 * END_HZ) / 4.8,
    );
  if (theater)
    planeAt(
      END_D,
      2 * END_HZ,
      cinemaMats().carpet,
      xc,
      y0 + 0.02,
      0,
      0,
      -Math.PI / 2,
      true,
      END_D / 3,
      (2 * END_HZ) / 3,
    );
  ceilRect(xa, xb, -END_HZ, END_HZ, inner);
  // room walls (inside faces; the solids are added once per end in endsBuild)
  const wm = theater ? E.facade : E.storeWall[si % 5],
    hh = inner - y0,
    wru = theater ? 4 : 16;
  planeAt(
    2 * END_HZ,
    hh,
    wm,
    xo(END_D - 0.02),
    y0 + hh / 2,
    0,
    ryM,
    0,
    true,
    (2 * END_HZ) / wru,
    theater ? hh / 4 : 1,
  );
  planeAt(
    END_D,
    hh,
    wm,
    xc,
    y0 + hh / 2,
    END_HZ - 0.02,
    Math.PI,
    0,
    true,
    END_D / wru,
    theater ? hh / 4 : 1,
  );
  planeAt(
    END_D,
    hh,
    wm,
    xc,
    y0 + hh / 2,
    -END_HZ + 0.02,
    0,
    0,
    true,
    END_D / wru,
    theater ? hh / 4 : 1,
  );
  // ---- storefront ----
  const segs = theater
    ? [
        [-22, -14, 'pier'],
        [-14, -5, 'door'],
        [-5, 5, 'pier'],
        [5, 14, 'door'],
        [14, 22, 'pier'],
      ]
    : [
        [-22, -21, 'pier'],
        [-21, -13, 'win'],
        [-13, -5, 'door'],
        [-5, 5, 'pier'],
        [5, 13, 'door'],
        [13, 21, 'win'],
        [21, 22, 'pier'],
      ];
  addSolid(X - 0.2, X + 0.2, hY, topS, -END_HZ, END_HZ); // header over the whole front: lintel 3.2 m up -> people walk in, the boss (4.8 m) cannot
  planeAt(
    2 * WZ,
    top - hY,
    E.facade,
    X - o * 0.21,
    (hY + top) / 2,
    0,
    ryM,
    0,
    true,
    (2 * WZ) / 4,
    (top - hY) / 4,
  );
  planeAt(
    2 * END_HZ,
    inner - hY,
    E.facadeIn,
    X + o * 0.21,
    (hY + inner) / 2,
    0,
    ryIn,
    0,
    true,
    (2 * END_HZ) / 4,
    (inner - hY) / 4,
  );
  for (const s of [1, -1]) {
    addSolid(
      mn(X - o * 0.2, X + o * 1.2),
      mx(X - o * 0.2, X + o * 1.2),
      y0,
      topS,
      s > 0 ? END_HZ : -WZ,
      s > 0 ? WZ : -END_HZ,
    );
    planeAt(
      WZ - END_HZ,
      hY - y0,
      E.facade,
      X - o * 0.21,
      (y0 + hY) / 2,
      (s * (WZ + END_HZ)) / 2,
      ryM,
      0,
      true,
      (WZ - END_HZ) / 4,
      (hY - y0) / 4,
    );
    eDeco(0.07, top - y0 - 0.6, 0.07, neon, X - o * 0.26, (y0 + top - 0.6) / 2, s * (END_HZ + 0.1));
  }
  eDeco(0.06, 0.06, 2 * WZ - 0.4, neon, X - o * 0.25, hY + 0.04, 0);
  for (const [z0, z1, k] of segs) {
    const zc = (z0 + z1) / 2,
      w = z1 - z0,
      lh = hY - y0;
    if (k === 'pier') {
      addSolid(X - 0.2, X + 0.2, y0, hY, z0, z1);
      planeAt(w, lh, E.facade, X - o * 0.21, y0 + lh / 2, zc, ryM, 0, true, w / 4, lh / 4);
      planeAt(w, lh, E.facadeIn, X + o * 0.21, y0 + lh / 2, zc, ryIn, 0, true, w / 4, lh / 4);
    } else if (k === 'door') {
      // open entrance: neon jambs, jamb faces and a soffit under the lintel
      for (const z of [z0, z1])
        eDeco(0.08, lh, 0.08, neon2, X - o * 0.25, y0 + lh / 2, z + (z === z0 ? 0.06 : -0.06));
      planeAt(0.42, lh, E.facadeIn, X, y0 + lh / 2, z0 + 0.002, 0, 0, true);
      planeAt(0.42, lh, E.facadeIn, X, y0 + lh / 2, z1 - 0.002, Math.PI, 0, true);
      planeAt(0.42, w, E.facadeIn, X, hY - 0.002, zc, 0, Math.PI / 2, true, 0.1, w / 4);
    } else {
      // display window: glass (solid + shootable), raised window box, posed display figures
      addSolid(X - 0.08, X + 0.08, y0, hY, z0, z1);
      const gl = planeAt(w, lh, M.glass, X - o * 0.02, y0 + lh / 2, zc, ryM, 0, true);
      gl.userData.endGlass = true;
      ENDS.glass.push(gl);
      eDeco(0.07, 0.07, w, neon2, X - o * 0.12, y0 + 0.47, zc);
      eDeco(0.07, 0.07, w, neon2, X - o * 0.12, hY - 0.09, zc);
      const sg = z0 < 0 ? -1 : 1,
        inn = sg < 0 ? z1 : z0,
        bz0 = mn(sg * END_HZ, inn),
        bz1 = mx(sg * END_HZ, inn),
        bw = bz1 - bz0,
        bc = (bz0 + bz1) / 2;
      boxAt(2.3, 0.45, bw, E.pedestal, xo(1.3), y0, bc, true, true, false);
      addSolid(mn(xo(2.4), xo(2.55)), mx(xo(2.4), xo(2.55)), y0, hY, bz0, bz1);
      planeAt(bw, lh - 0.45, E.backdrop, xo(2.39), y0 + 0.45 + (lh - 0.45) / 2, bc, ryM, 0, true);
      planeAt(bw, lh, E.facadeIn, xo(2.56), y0 + lh / 2, bc, ryIn, 0, true, bw / 4, lh / 4);
      addSolid(mn(X, xo(2.55)), mx(X, xo(2.55)), y0, hY, inn - 0.06, inn + 0.06);
      planeAt(
        2.5,
        lh,
        E.backdrop,
        xo(1.3),
        y0 + lh / 2,
        inn + sg * 0.07,
        sg > 0 ? 0 : Math.PI,
        0,
        true,
        0.3,
        1,
      );
      planeAt(
        2.5,
        lh,
        E.facadeIn,
        xo(1.3),
        y0 + lh / 2,
        inn - sg * 0.07,
        sg > 0 ? Math.PI : 0,
        0,
        true,
        2.5 / 4,
        lh / 4,
      );
      for (let k2 = 0; k2 < 3; k2++) {
        const pose = (inst.wi * 3 + k2) % 4,
          jit = [0.3, -0.15, -0.4, 0.2][(inst.wi + k2) % 4];
        inst.fig[pose].push([
          xo(1.25 + (k2 === 1 ? 0.25 : 0)),
          y0 + 0.45,
          zc + (k2 - 1) * 2.6,
          ryM + jit,
        ]);
      }
      inst.wi++;
    }
  }
  const room = {
    sd,
    fl,
    name,
    kind: theater ? 'cinema' : 'anchor',
    x0: xa,
    x1: xb,
    z0: -END_HZ,
    z1: END_HZ,
    y0,
    X,
    o,
    entrances: segs.filter((s) => s[2] === 'door').map((s) => [s[0], s[1]]),
    windows: segs.filter((s) => s[2] === 'win').map((s) => [s[0], s[1]]),
  };
  ENDS.rooms.push(room);
  ENDS.fronts.push({ f: fl, x0: xa, x1: xb, z0: -END_HZ, z1: END_HZ, name });
  MAP_STORES.push({ k: room.kind, f: y0, name, x0: xa, x1: xb, z0: -END_HZ, z1: END_HZ, end: sd });
  for (const d of [2.6, 5.6])
    for (const z of [-16, -8, 0, 8, 16]) inst.panel.push([xo(d), inner - 0.03, z, 0]);
  eDeco(0.06, 0.06, 2 * END_HZ - 0.4, neon, xo(END_D - 0.1), inner - 0.22, 0);
  if (!theater) {
    const [c1, c2, sub] = END_SIGN_COLS[si];
    const sg = signBox(16, 1.5, 0.3, endSign(name, c1, c2, 16, 1.5, sub));
    sg.rotation.y = ryM;
    sg.position.set(X - o * 0.36, y0 + (fl === 2 ? 4.4 : 4.15), 0);
    scene.add(sg);
    tagSign(sg, name, 'sign');
    room.sign = sg;
    planeAt(5.6, 2.1, cinemaMats().sale, X - o * 0.23, y0 + 1.75, 0, ryM, 0, false);
    // sales floor: display tables (solid + shootable), cash wrap, round + straight clothing racks (solid)
    const table = (d, z, dl, zl) => {
      boxAt(dl, 0.06, zl, E.tableTop, xo(d), y0 + 0.78, z, false, true, false);
      boxAt(dl - 0.25, 0.78, zl - 0.3, E.tableBase, xo(d), y0, z, true, true, false);
      inst.stack.push([xo(d), y0 + 0.84, z, 0, zl / 2.6]);
    };
    table(4.6, 0, 1.2, 3.0);
    table(6.8, 18.5, 1.2, 2.4);
    table(6.8, -18.5, 1.2, 2.4);
    boxAt(1.0, 1.05, 4.0, E.counter, xo(7.0), y0, 0, true, true, false);
    eDeco(0.04, 0.06, 4.0, neon, xo(6.48), y0 + 0.95, 0);
    eDeco(0.4, 0.3, 0.45, M.dark, xo(7.0), y0 + 1.2, 0.8);
    for (const [d, z] of [
      [3.6, 9],
      [3.6, -9],
      [5.9, 11.8],
      [5.9, -11.8],
      [3.9, 17.6],
      [3.9, -17.6],
    ]) {
      inst.round.push([xo(d), y0, z, 0]);
      addSolid(xo(d) - 0.62, xo(d) + 0.62, y0, y0 + 1.5, z - 0.62, z + 0.62);
    }
    for (const z of [7, -7]) {
      inst.line.push([xo(7.4), y0, z, 0]);
      addSolid(xo(7.4) - 0.3, xo(7.4) + 0.3, y0, y0 + 1.5, z - 1.32, z + 1.32);
    }
    for (const z of [21.3, -21.3]) {
      inst.line.push([xo(4.8), y0, z, Math.PI / 2]);
      addSolid(xo(4.8) - 1.32, xo(4.8) + 1.32, y0, y0 + 1.5, z - 0.3, z + 0.3);
    }
  } else endTheater(room, inst, { X, o, ryM, y0, xo, hY });
}
// ---------- STARLIGHT CINEMA 8: marquee, letter board, poster cases, ticket booth, lobby ----------
function endTheater(room, inst, P) {
  const E = endMats(),
    C = cinemaMats(),
    { X, o, ryM, y0, xo } = P,
    fx = (d) => X - o * d; // fx: towards the mall
  if (!E.red) {
    E.red = std({ color: 0xc81e3a, roughness: 0.4 });
    E.pop = std({ color: 0xffe08a, roughness: 0.9, emissive: 0xffb830, emissiveIntensity: 0.55 });
  }
  // marquee: projects 2.2 m over the balcony walkway, bottom 3.45 m above the floor
  const mb = y0 + 3.45,
    mt = 16.6,
    MZ = 12.5,
    mcx = fx(1.1);
  boxAt(2.2, mt - mb, 2 * MZ, E.counter, mcx, mb, 0, true, true, false);
  const ff = fx(2.2) - o * 0.006;
  const nameP = planeAt(24, 0.7, C.name, ff, 16.1, 0, ryM, 0, false);
  tagSign(nameP, 'STARLIGHT CINEMA 8', 'sign');
  const board = planeAt(24, 0.85, C.board, ff, 15.22, 0, ryM, 0, false);
  tagSign(board, 'NOW SHOWING', 'sign');
  board.userData.cinemaBoard = CINEMA_TITLES.slice();
  const strips = [];
  for (const [y, h] of [
    [16.52, 0.13],
    [15.72, 0.09],
    [14.72, 0.13],
  ])
    strips.push(
      planeAt(2 * MZ - 0.2, h, E.bulbs, ff - o * 0.002, y, 0, ryM, 0, false, 2 * MZ - 0.2, 1),
    );
  strips.push(
    planeAt(2.2, 2 * MZ, E.bulbs, mcx, mb - 0.006, 0, 0, Math.PI / 2, false, 2.2, 2 * MZ * 4),
  );
  for (const s of [1, -1]) {
    strips.push(
      planeAt(
        2.2,
        0.13,
        E.bulbs,
        mcx,
        16.52,
        s * (MZ + 0.006),
        s > 0 ? 0 : Math.PI,
        0,
        false,
        2.2,
        1,
      ),
    );
    strips.push(
      planeAt(
        2.2,
        0.13,
        E.bulbs,
        mcx,
        14.72,
        s * (MZ + 0.006),
        s > 0 ? 0 : Math.PI,
        0,
        false,
        2.2,
        1,
      ),
    );
    planeAt(2.0, 1.6, C.nums[7], mcx, 15.62, s * (MZ + 0.004), s > 0 ? 0 : Math.PI, 0, false);
  }
  for (const m of strips) {
    m.userData.dynamic = true;
    m.userData.marqueeBulbs = true;
  }
  ENDS.theater = {
    marquee: [mn3(X, fx(2.2)), mx3(X, fx(2.2)), mb, mt, -MZ, MZ],
    strips,
    board,
    name: nameP,
  };
  // lit poster cases on the front piers
  [-19.6, -16.0, 16.0, 19.6].forEach((z, i) => {
    eDeco(0.14, 2.3, 1.55, E.counter, fx(0.28), y0 + 1.55, z);
    planeAt(1.3, 1.95, C.posters[i % 4], fx(0.36), y0 + 1.55, z, ryM, 0, false);
    for (const y of [y0 + 0.38, y0 + 2.72])
      eDeco(0.05, 0.05, 1.55, i % 2 ? E.nCyan : E.nPink, fx(0.37), y, z);
    addSolid(mn3(X, fx(0.4)), mx3(X, fx(0.4)), y0, y0 + 2.75, z - 0.8, z + 0.8);
  });
  // glass ticket booth in front of the centre pier
  const bc = fx(1.2);
  boxAt(2.4, 1.0, 4.4, E.counter, bc, y0, 0, false, true, false);
  eDeco(0.05, 0.07, 4.4, E.nPink, fx(2.42), y0 + 0.9, 0);
  planeAt(4.4, 1.5, M.glass, fx(2.36), y0 + 1.75, 0, ryM, 0, true);
  for (const s of [1, -1]) planeAt(2.36, 1.5, M.glass, bc, y0 + 1.75, s * 2.18, 0, 0, true);
  for (const s of [1, -1]) eDeco(0.07, 1.5, 0.07, E.chrome, fx(2.36), y0 + 1.75, s * 2.17);
  boxAt(2.6, 0.2, 4.7, E.counter, bc, y0 + 2.5, 0, false, true, false);
  eDeco(0.05, 0.05, 4.7, E.nCyan, fx(2.52), y0 + 2.6, 0);
  {
    const t = signBox(2.6, 0.62, 0.12, C.tickets);
    t.rotation.y = ryM;
    t.position.set(fx(2.3), y0 + 3.02, 0);
    scene.add(t);
    tagSign(t, 'TICKETS', 'sign');
  }
  planeAt(2.0, 1.0, C.prices, fx(0.23), y0 + 1.9, 0, ryM, 0, false);
  addSolid(mn3(X, fx(2.45)), mx3(X, fx(2.45)), y0, y0 + 2.7, -2.35, 2.35);
  ENDS.theater.booth = [mn3(X, fx(2.45)), mx3(X, fx(2.45)), -2.35, 2.35];
  // lobby: concession stand (counter, popcorn machine, soda fountain, menu board), closed auditorium doors 1-8, standees
  boxAt(1.0, 1.05, 14, E.counter, xo(6.1), y0, 0, true, true, false);
  planeAt(14, 0.9, C.counterFront, xo(5.59), y0 + 0.55, 0, ryM, 0, false);
  boxAt(1.1, 0.05, 14.1, E.chrome, xo(6.1), y0 + 1.05, 0, false, true, false);
  {
    const px = xo(6.1),
      pz = -4.5,
      cy = y0 + 1.1;
    boxAt(0.8, 0.25, 0.9, E.red, px, cy, pz, false, true, false);
    const gb = eDeco(0.78, 0.74, 0.88, M.glass, px, cy + 0.62, pz);
    gb.userData.popcorn = true;
    eDeco(0.72, 0.3, 0.82, E.pop, px, cy + 0.41, pz);
    eDeco(0.22, 0.14, 0.22, E.chrome, px, cy + 0.86, pz);
    boxAt(0.86, 0.12, 0.96, E.red, px, cy + 0.99, pz, false, true, false);
    for (const s of [1, -1])
      eDeco(0.03, 0.74, 0.03, E.nYel, px - o * 0.39, cy + 0.62, pz + s * 0.44);
    ENDS.theater.popcorn = [px, cy, pz];
    boxAt(0.6, 0.7, 1.4, E.chrome, px, cy, 4.0, false, true, false);
    [ENEON.PINK, ENEON.CYAN, ENEON.YEL, ENEON.GRN].forEach((c, i) =>
      eDeco(0.02, 0.22, 0.28, E.neons[i], px - o * 0.31, cy + 0.45, 3.5 + i * 0.33),
    );
    eDeco(0.4, 0.3, 0.45, M.dark, px, cy + 0.15, 0.6);
  }
  planeAt(10, 1.56, C.menu, xo(7.97), y0 + 3.1, 0, ryM, 0, false);
  // All eight auditorium doors in one row on the back wall, numbered 1..8 from the far RIGHT (-z, facing into the theater from the mall) to the far LEFT (+z)
  [-19.5, -15.5, -11.5, -7.5, 7.5, 11.5, 15.5, 19.5].forEach((z, i) => {
    const n = i + 1;
    planeAt(2.4, 2.6, C.door, xo(7.97), y0 + 1.3, z, ryM, 0, false);
    planeAt(0.7, 0.7, C.nums[n - 1], xo(7.96), y0 + 3.0, z, ryM, 0, false);
  });
  for (const [z, i] of [
    [17.8, 2],
    [-17.8, 3],
  ]) {
    boxAt(0.12, 1.75, 1.1, E.counter, xo(3.4), y0, z, true, true, false);
    planeAt(1.0, 1.5, C.posters[i], xo(3.4) - o * 0.065, y0 + 0.95, z, ryM, 0, false);
  }
  room.doors = 8;
}
const mn3 = Math.min,
  mx3 = Math.max;

// ---------- wing anchor department stores (BELMONT & CO. north, GRAND MERCANTILE south): per-level high sign + lit glass display windows ----------
const WING_INST = { fig: [[], [], [], []], stack: [] }; // merged into the end-room instanced decor by endsBuild
const WING_SUBS = [
  'FASHIONS \u00b7 BEAUTY \u00b7 GIFTS',
  'HOME \u00b7 FURNITURE \u00b7 ELECTRONICS',
  'SHOES \u00b7 TOYS \u00b7 SPORTING GOODS',
];
function wingAnchorFronts(W) {
  const E = endMats(),
    { c, s } = W,
    dir = -s,
    zw = s * (WZ1 - 0.3),
    ry = s > 0 ? Math.PI : 0,
    cols = s > 0 ? [ENEON.PINK, ENEON.CYAN] : [ENEON.YEL, ENEON.PUR];
  if (!E.wm)
    E.wm = [0xff6fb8, 0x4fd8ff, 0xffe066, 0xb08cff, 0x7dffa0, 0xff9c5a].map((col) =>
      std({ color: col, roughness: 0.6, emissive: col, emissiveIntensity: 0.3 }),
    );
  [0, F1, F2].forEach((y0, lvl) => {
    // store name: high on the fascia (centre 3.95 m above this level's floor, bottom edge 3.25 m - well above head height), over the closed doors
    const sg = signBox(15, 1.4, 0.3, endSign(W.anchor, cols[0], cols[1], 15, 1.4, WING_SUBS[lvl]));
    sg.rotation.y = ry;
    sg.position.set(c, y0 + 3.95, s * (WZ1 - 0.6));
    scene.add(sg);
    tagSign(sg, W.anchor, 'sign');
    for (const sx of [-1, 1]) {
      const xc = c + sx * 16.4,
        w = 10.8,
        dp = 1.35,
        h = 3.0,
        zc = zw + (dir * dp) / 2,
        zg = zw + dir * dp,
        neon = E.neons[(lvl + (s > 0 ? 0 : 2) + (sx > 0 ? 1 : 0)) % 5];
      planeAt(w, h + 0.2, E.backdrop, xc, y0 + (h + 0.2) / 2, zw + dir * 0.03, ry, 0, true);
      planeAt(dp, h, E.facadeIn, xc - w / 2, y0 + h / 2, zc, Math.PI / 2, 0, true);
      planeAt(dp, h, E.facadeIn, xc + w / 2, y0 + h / 2, zc, -Math.PI / 2, 0, true);
      planeAt(w, dp, E.facadeIn, xc, y0 + h, zc, 0, Math.PI / 2, false);
      boxAt(w, 0.2, dp - 0.05, E.pedestal, xc, y0, zc, false, true, false);
      for (const d of [0.45, 1.0])
        eDeco(w - 0.6, 0.05, 0.3, E.lightPanel, xc, y0 + h - 0.04, zw + dir * d);
      eDeco(w, 0.06, 0.06, neon, xc, y0 + 0.26, zg - dir * 0.08);
      eDeco(w, 0.06, 0.06, neon, xc, y0 + h - 0.1, zg - dir * 0.08);
      // shelf of boxed merchandise on the back wall
      eDeco(w - 1.2, 0.05, 0.32, E.chrome, xc, y0 + 2.3, zw + dir * 0.2);
      for (let k = 0; k < 9; k++) {
        const bh = 0.28 + 0.1 * (k % 3);
        eDeco(
          0.55,
          bh,
          0.26,
          E.wm[(k + lvl) % 6],
          xc - 4 + k * 1.0,
          y0 + 2.325 + bh / 2,
          zw + dir * 0.2,
        );
      }
      // glass + frame (solid so nobody walks into the window box; shootable glass like the end-room windows)
      const gl = planeAt(w, h - 0.2, M.glass, xc, y0 + 0.2 + (h - 0.2) / 2, zg, ry, 0, true);
      gl.userData.endGlass = true;
      ENDS.glass.push(gl);
      eDeco(w + 0.2, 0.18, 0.16, E.chrome, xc, y0 + h + 0.09, zg);
      eDeco(w + 0.2, 0.2, 0.16, E.chrome, xc, y0 + 0.1, zg);
      for (let i = 0; i < 4; i++)
        eDeco(0.07, h, 0.1, E.chrome, xc - w / 2 + (i * w) / 3, y0 + h / 2, zg);
      addSolid(
        xc - w / 2 - 0.1,
        xc + w / 2 + 0.1,
        y0,
        y0 + h + 0.2,
        Math.min(zw, zg + dir * 0.1),
        Math.max(zw, zg + dir * 0.1),
      );
      // four posed display figures on the plinth + two stacks of folded merchandise
      [-4.1, -1.4, 1.4, 4.1].forEach((rx, i) => {
        const pose = (lvl + i + (sx > 0 ? 1 : 0)) % 4;
        WING_INST.fig[pose].push([
          xc + rx,
          y0 + 0.2,
          zw + dir * 0.75,
          ry + [0.25, -0.2, 0.15, -0.3][i],
        ]);
      });
      for (const q of [-1, 1])
        WING_INST.stack.push([xc + q * 2.75, y0 + 0.2, zw + dir * 1.12, Math.PI / 2, 0.7]);
    }
  });
}
// ---------- build everything (called from buildLevel, before the kiosk maps are drawn) ----------
const FILL_SHOPS = [
  ['TOTALLY TOTES', 'clothes'],
  ['MOONWALK SHOES', 'clothes'],
  ['GLITTER GALAXY', 'toys'],
  ['DIAL-A-GADGET', 'tech'],
  ['RAINBOW RECORDS', 'records'],
  ['REWIND RANCH VIDEO', 'video'],
  ['PERM PALACE', 'clothes'],
  ['CARTRIDGE KINGDOM', 'arcade'],
  ['SOCK HOP SOCKS', 'clothes'],
  ['SPECS APPEAL', 'tech'],
  ['FUZZY DICE GIFTS', 'toys'],
  ['SWEATBAND STATION', 'clothes'],
];
function endsBuild() {
  const E = endMats(),
    inst = { fig: WING_INST.fig, round: [], line: [], stack: WING_INST.stack, panel: [], wi: 0 };
  for (const sd of ['W', 'E']) {
    const X = sd === 'W' ? WX0 : WX1,
      o = sd === 'W' ? -1 : 1,
      xo = (d) => X + o * d;
    // shell solids for the whole three-storey end block: back wall + side walls
    addSolid(
      mn3(xo(END_D), xo(END_D + 1)),
      mx3(xo(END_D), xo(END_D + 1)),
      0,
      CEIL + 2,
      -END_HZ - 1,
      END_HZ + 1,
    );
    for (const s of [1, -1])
      addSolid(
        mn3(X, xo(END_D + 1)),
        mx3(X, xo(END_D + 1)),
        0,
        CEIL + 2,
        s > 0 ? END_HZ : -END_HZ - 1,
        s > 0 ? END_HZ + 1 : -END_HZ,
      );
    for (let fl = 0; fl < 3; fl++) endRoom(sd, fl, inst);
  }
  // instanced decor (one draw call per kind)
  const vc = std({ vertexColors: true, roughness: 0.35, metalness: 0.05 }),
    q = new THREE.Quaternion(),
    m4 = new THREE.Matrix4(),
    up = new THREE.Vector3(0, 1, 0);
  const mkI = (geo, list, kind, mat = vc) => {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => {
      q.setFromAxisAngle(up, p[3]);
      m4.compose(new THREE.Vector3(p[0], p[1], p[2]), q, new THREE.Vector3(1, 1, p[4] || 1));
      im.setMatrixAt(i, m4);
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    im.receiveShadow = true;
    im.userData.dynamic = true;
    im.userData.endDecor = kind;
    scene.add(im);
    ENDS.decor.push(im);
    return im;
  };
  for (let p = 0; p < 4; p++) mkI(eFigureGeo(p), inst.fig[p], 'figure' + p);
  mkI(eRackGeo('round'), inst.round, 'roundRack');
  mkI(eRackGeo('line'), inst.line, 'lineRack');
  mkI(eRackGeo('stack'), inst.stack, 'stacks');
  mkI(new THREE.BoxGeometry(1.6, 0.04, 0.6), inst.panel, 'lights', E.lightPanel);
  ENDS.figures = inst.fig.reduce((a, l) => a + l.length, 0);
  ENDS.figurePos = [].concat(...inst.fig);
  // wing-end storefronts: the last 19 m of each wing side wall on every floor (local RNG so the level's random sequence is untouched)
  let fi = 0;
  const r0 = Math.random;
  Math.random = erand;
  try {
    for (const W of WINGS)
      for (const [fy, fh] of [
        [0, 4.5],
        [F1, 4.5],
        [F2, 5.2],
      ])
        for (const sx of [-1, 1]) {
          const [n, t] = FILL_SHOPS[fi];
          shopX(n, t, 400 + fi * 5 + (fi % 2 ? 2 : 0), W.s * 113, fy, fh, sx, W.c + sx * WHW);
          ENDS.filled.push({
            name: n,
            kind: 'storefront',
            where:
              W.name +
              ' ' +
              (sx < 0 ? 'west' : 'east') +
              ' side wall, level ' +
              (floorIdx(fy) + 1) +
              ', z ' +
              W.s * 113,
          });
          fi++;
        }
  } finally {
    Math.random = r0;
  }
}
function updateEnds(time) {
  if (END_MATS) END_MATS.bulbTex.offset.x = -(Math.floor(time * 7) % 4) / 4;
}
