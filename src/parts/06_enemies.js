// ================= MANNEQUINS =================
const MG = {
  pelvis: new THREE.CapsuleGeometry(0.1, 0.14, 6, 16),
  chest: new THREE.CapsuleGeometry(0.16, 0.3, 8, 18),
  neck: new THREE.CylinderGeometry(0.042, 0.052, 0.13, 14),
  head: new THREE.SphereGeometry(0.12, 30, 22),
  upper: new THREE.CapsuleGeometry(0.046, 0.22, 4, 14),
  fore: new THREE.CapsuleGeometry(0.04, 0.2, 4, 14),
  hand: new THREE.CapsuleGeometry(0.033, 0.075, 4, 12),
  thigh: new THREE.CapsuleGeometry(0.068, 0.3, 4, 14),
  shin: new THREE.CapsuleGeometry(0.052, 0.32, 4, 14),
  foot: new THREE.CapsuleGeometry(0.042, 0.13, 4, 12),
  joint: new THREE.SphereGeometry(0.05, 18, 14),
  seam: new THREE.TorusGeometry(1, 0.065, 6, 30),
  rod: new THREE.CylinderGeometry(0.013, 0.013, 1, 10),
  base: new THREE.CylinderGeometry(0.2, 0.23, 0.035, 32),
  cap: new THREE.CylinderGeometry(0.03, 0.045, 0.06, 14),
  tag: new THREE.PlaneGeometry(0.07, 0.1),
  string: new THREE.CylinderGeometry(0.002, 0.002, 1, 4),
};
const HG = {
  body: new THREE.BoxGeometry(0.64, 0.95, 0.52),
  legs: new THREE.BoxGeometry(0.52, 0.8, 0.42),
  head: new THREE.SphereGeometry(0.25, 10, 8),
};
const hitMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
// glossy fiberglass needs something to reflect: a tiny neon "store" environment just for mannequins
const MANNE_ENV = (() => {
  const pm = new THREE.PMREMGenerator(renderer),
    s = new THREE.Scene();
  s.background = new THREE.Color(0x1a1030);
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
  mk(8, 3, 0, 7, 0, 0xfff4f0, 3.0);
  mk(2, 6, -6, 1, 2, 0xff4fb8, 2.4);
  mk(2, 6, 6, 1, -2, 0x3ff0ff, 2.4);
  mk(10, 2, 0, -5, 0, 0x2a1840, 1);
  mk(6, 3, 0, 2, -7, 0x6a4aa8, 1.2);
  mk(6, 3, 0, 2, 7, 0xffc8e8, 1.0);
  const t = pm.fromScene(s, 0.04).texture;
  pm.dispose();
  return t;
})();
const TAGTEX = ['$19.99', '$24.99', 'SALE', '$9.99', 'NEW'].map((txt, i) => {
  const [c, g] = mkc(96, 136);
  const sale = i === 2;
  g.fillStyle = sale ? '#ff3fb4' : '#fbf8f0';
  g.beginPath();
  g.moveTo(48, 2);
  g.lineTo(94, 26);
  g.lineTo(94, 134);
  g.lineTo(2, 134);
  g.lineTo(2, 26);
  g.closePath();
  g.fill();
  g.fillStyle = '#1a1030';
  g.beginPath();
  g.arc(48, 22, 7, 0, 7);
  g.fill();
  g.fillStyle = sale ? '#fff' : '#1a1030';
  g.textAlign = 'center';
  g.font = 'bold 13px Arial';
  g.fillText(sale ? 'STARLIGHT' : 'PRICE', 48, 52);
  g.font = 'bold ' + (txt.length > 5 ? 22 : 27) + 'px Arial';
  g.fillText(txt, 48, 90);
  g.fillRect(14, 106, 68, 3);
  g.font = '11px Arial';
  g.fillText('GALLERIA', 48, 124);
  return T(c, true, false);
});
const SKINS = [0xeceef3, 0xe3e5ec, 0xd9dbe4, 0xefece6],
  FAST_SKINS = [0xb7c4d8, 0xc9d1da, 0xcfc6e0];
const CLOTH = [0x1f3a5f, 0x2e2f3a, 0x0f5c63, 0x4a2a5c, 0x6a2d3a, 0x3a3f4a, 0xd9dce6],
  PANTS = [0x1b2a44, 0x2a2d38, 0x3c3f4c, 0xcfd2dc, 0x14323a];
const enemies = [],
  debris = [];
const MANNE_MATS = new Map();
function sharedManneMat(key, make) {
  let m = MANNE_MATS.get(key);
  if (!m) {
    m = make();
    m.userData.shared = true;
    MANNE_MATS.set(key, m);
  }
  return m;
}
function disposeManneMat(m) {
  if (m && !m.userData.shared) m.dispose();
}
let shootDirty = true,
  shootables = [];
function getShootables() {
  if (shootDirty) {
    shootables = levelMeshes.slice();
    for (const e of enemies) for (const p of e.hits) shootables.push(p);
    shootDirty = false;
  }
  return shootables;
}
const inB = (p, b) => p.x > b[0] && p.x < b[1] && p.z > b[2] && p.z < b[3];
const inZ = (p, z) => p.x > z[0] && p.x < z[1] && p.z > z[2] && p.z < z[3];
function connAt(p) {
  for (const c of CONNS)
    if (inZ(p, c.inner || c.zone) && p.y > FLOORS[c.fa] - 0.3 && p.y < FLOORS[c.fb] + 0.3) return c;
  return null;
}
function connAligned(p, c, r) {
  if (!c || c.center == null || c.halfW == null) return true;
  const lat = c.axis === 'z' ? p.x : p.z;
  return Math.abs(lat - c.center) <= Math.max(0.25, c.halfW - r - 0.12);
}
const d2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const STEER = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4, 2.0, -2.0, 2.7, -2.7];
function turnTo(a, b, mx) {
  const d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
  return a + clamp(d, -mx, mx);
}

// ---- navigation grid (A* on 2-unit cells, per level) ----
const NAVS = 2,
  NX0 = -124,
  NZ0 = -130,
  NNX = Math.ceil(290 / NAVS),
  NNZ = Math.ceil(260 / NAVS),
  NAVC = [new Uint8Array(NNX * NNZ), new Uint8Array(NNX * NNZ), new Uint8Array(NNX * NNZ)]; // one grid per floor
const inRampZone = (x, z) => {
  for (const c of CONNS) {
    const b = c.zone;
    if (x > b[0] - 0.8 && x < b[1] + 0.8 && z > b[2] - 0.6 && z < b[3] + 0.6) return true;
  }
  return false;
};
function navFree(lv, ix, iz) {
  if (ix < 0 || iz < 0 || ix >= NNX || iz >= NNZ) return false;
  const k = iz * NNX + ix,
    c = NAVC[lv];
  if (!c[k]) {
    const x = NX0 + (ix + 0.5) * NAVS,
      z = NZ0 + (iz + 0.5) * NAVS;
    const y0 = FLOORS[lv];
    c[k] =
      inRampZone(x, z) ||
      blocked(x, z, y0, y0 + 1.8, 0.55) ||
      Math.abs(groundAt(x, z, y0, 0.3) - y0) > 0.25
        ? 2
        : 1; /* blocked, connector footprint, or no floor (void) */
  }
  return c[k] === 1;
}
const navCell = (x, z) => [Math.floor((x - NX0) / NAVS), Math.floor((z - NZ0) / NAVS)];
const NAVE = [0, 1, 2].map(() => new Int8Array(NNX * NNZ * 8));
/* is the straight hop between two neighbouring cell centres clear? (catches small obstacles that fit between coarse cell centres) */
function navEdge(lv, cx, cz, dx, dz) {
  const d = (dz + 1) * 3 + dx + 1,
    k = (cz * NNX + cx) * 8 + (d > 4 ? d - 1 : d),
    c = NAVE[lv];
  if (!c[k]) {
    const x = NX0 + (cx + 0.5) * NAVS,
      z = NZ0 + (cz + 0.5) * NAVS,
      y0 = FLOORS[lv];
    let ok = 1;
    for (const t of [0.3, 0.5, 0.7])
      if (blocked(x + dx * NAVS * t, z + dz * NAVS * t, y0, y0 + 1.8, 0.3)) {
        ok = 2;
        break;
      }
    c[k] = ok;
  }
  return c[k] === 1;
}
function navNearest(lv, ix, iz) {
  if (navFree(lv, ix, iz)) return [ix, iz];
  for (let r = 1; r < 8; r++)
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (navFree(lv, ix + dx, iz + dz)) return [ix + dx, iz + dz];
      }
  return null;
}
// ---- grid A* shared by the mannequin navigator (navPath) and the boss navigator (bossNavPath) ----
// A binary min-heap of (priority, cell) pairs packed into two parallel typed arrays, so queueing a node never allocates.
class NavHeap {
  constructor(capacity = 2048) {
    this.prio = new Float64Array(capacity);
    this.cell = new Int32Array(capacity);
    this.size = 0;
  }
  clear() {
    this.size = 0;
  }
  grow() {
    const prio = new Float64Array(this.prio.length * 2),
      cell = new Int32Array(this.cell.length * 2);
    prio.set(this.prio);
    cell.set(this.cell);
    this.prio = prio;
    this.cell = cell;
  }
  push(prio, cell) {
    if (this.size === this.prio.length) this.grow();
    let i = this.size++;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.prio[parent] <= prio) break;
      this.prio[i] = this.prio[parent];
      this.cell[i] = this.cell[parent];
      i = parent;
    }
    this.prio[i] = prio;
    this.cell[i] = cell;
  }
  // removes the lowest-priority entry and returns its cell
  pop() {
    const top = this.cell[0],
      n = --this.size;
    if (n > 0) {
      const prio = this.prio[n],
        cell = this.cell[n];
      let i = 0;
      for (;;) {
        let m = i,
          mp = prio;
        const c1 = 2 * i + 1,
          c2 = c1 + 1;
        if (c1 < n && this.prio[c1] < mp) {
          m = c1;
          mp = this.prio[c1];
        }
        if (c2 < n && this.prio[c2] < mp) m = c2;
        if (m === i) break;
        this.prio[i] = this.prio[m];
        this.cell[i] = this.cell[m];
        i = m;
      }
      this.prio[i] = prio;
      this.cell[i] = cell;
    }
    return top;
  }
}
// Per-search working memory for one nav grid. 'mark' holds the stamp of the search that last touched a cell, so nothing needs clearing between searches.
class NavScratch {
  constructor() {
    this.g = new Float32Array(NNX * NNZ); // cost so far
    this.from = new Int32Array(NNX * NNZ); // previous cell on the best known route (-1 at the start)
    this.mark = new Int32Array(NNX * NNZ);
    this.stamp = 0;
    this.heap = new NavHeap();
  }
}
const NAV_SCRATCH = new NavScratch();
const NAV_MAX_ITERS = 30000;
const NAV_DIAGONAL_COST = 1.414;
// 8-connected A* over the nav grid. Cells are indexed iz * NNX + ix.
//   walkable(ix, iz)         -> may a body stand in this cell?
//   edgeFree(cx, cz, dx, dz) -> may it step from cell (cx, cz) by (dx, dz)?
// The search ends at cell 'goal' (-1 = never). The heuristic aims at cell (tx, tz). With 'trackClosest' it also remembers the visited cell
// nearest (tx, tz). Returns { found, end }: 'end' is the goal when found, else that closest cell (or the start when not tracking).
function gridAStar(S, start, goal, tx, tz, walkable, edgeFree, maxIters, trackClosest) {
  const { g, from, mark, heap } = S,
    stamp = ++S.stamp;
  heap.clear();
  heap.push(0, start);
  g[start] = 0;
  from[start] = -1;
  mark[start] = stamp;
  let found = false,
    iters = 0,
    end = start,
    endDist = 1e9;
  while (heap.size && iters++ < maxIters) {
    const cur = heap.pop(),
      cx = cur % NNX,
      cz = (cur / NNX) | 0;
    if (trackClosest) {
      const d = (cx - tx) * (cx - tx) + (cz - tz) * (cz - tz);
      if (d < endDist) {
        endDist = d;
        end = cur;
      }
    }
    if (cur === goal) {
      found = true;
      end = cur;
      break;
    }
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = cx + dx,
          nz = cz + dz;
        if (!walkable(nx, nz) || !edgeFree(cx, cz, dx, dz)) continue;
        if (dx && dz && (!walkable(cx + dx, cz) || !walkable(cx, cz + dz))) continue; // no cutting corners
        const k = nz * NNX + nx,
          ng = g[cur] + (dx && dz ? NAV_DIAGONAL_COST : 1);
        if (mark[k] === stamp && g[k] <= ng) continue;
        mark[k] = stamp;
        g[k] = ng;
        from[k] = cur;
        const hx = Math.abs(nx - tx),
          hz = Math.abs(nz - tz);
        heap.push(ng + (hx + hz) + (NAV_DIAGONAL_COST - 2) * Math.min(hx, hz), k);
      }
  }
  return { found, end };
}
// walks the 'from' links back from cell 'end' and returns the route as world-space nodes (y = floor height of level lv), start first
function tracePath(S, lv, end) {
  const out = [];
  for (let k = end; k !== -1; k = S.from[k])
    out.push(
      new V3(NX0 + ((k % NNX) + 0.5) * NAVS, FLOORS[lv], NZ0 + (((k / NNX) | 0) + 0.5) * NAVS),
    );
  out.reverse();
  return out;
}
function navPath(lv, ax, az, bx, bz) {
  let a = navCell(ax, az),
    b = navCell(bx, bz);
  a = navNearest(lv, a[0], a[1]);
  b = navNearest(lv, b[0], b[1]);
  if (!a || !b) return null;
  const goal = b[1] * NNX + b[0],
    res = gridAStar(
      NAV_SCRATCH,
      a[1] * NNX + a[0],
      goal,
      b[0],
      b[1],
      (ix, iz) => navFree(lv, ix, iz),
      (cx, cz, dx, dz) => navEdge(lv, cx, cz, dx, dz),
      NAV_MAX_ITERS,
      false,
    );
  return res.found ? tracePath(NAV_SCRATCH, lv, goal) : null;
}
function lineFree(x0, z0, x1, z1, y, r, avoidRamps) {
  const d = Math.hypot(x1 - x0, z1 - z0),
    n = Math.ceil(d / 0.5);
  for (let i = 1; i < n; i++) {
    const t = i / n,
      sx = x0 + (x1 - x0) * t,
      sz = z0 + (z1 - z0) * t;
    if (avoidRamps && inRampZone(sx, sz)) return false;
    if (blocked(sx, sz, y, y + 1.8, r)) return false;
  }
  return true;
}
// Mannequin body and behaviour tuning (metres, seconds, m/s unless noted).
const MANNEQUIN = {
  RADIUS: 0.36, // collision cylinder radius at scale 1
  HEIGHT: 1.85, // collision cylinder height at scale 1
  BOSS_RADIUS: 0.3, // the Colossus is built slimmer than an ordinary mannequin
  WAKE_TIME: 0.55, // seconds of 'waking' twitching before the hunt starts
  IDLE_DAMP: 0.8, // per-frame horizontal velocity damping while frozen or waking
  KNOCK_PUSH: 4, // horizontal shove from a knock-back
  KNOCK_POP: 2.5, // upward hop from a knock-back
  KNOCK_DAMP: 3, // horizontal velocity decay rate (1/s) while knocked back
  KNOCK_RISE_AT: 0.55, // below this much knock time left the mannequin gets back up
  KNOCK_TILT: 1.5, // how far (rad) it topples while knocked down
  CHARGE_RANGE: 9, // closer than this (and roughly level) it sprints straight at the player
  FAR_RANGE: 22, // farther than this it also runs, to catch up
  STOP_RANGE: 0.95, // it stops walking when this close to the player
  MELEE_RANGE: 1.4,
  MELEE_COOLDOWN: 1.05,
  MELEE_WINDUP: 0.35, // length of the swing animation
};
class Mannequin {
  constructor(x, y, z, o) {
    this.pos = new V3(x, y, z);
    this.vel = new V3();
    this.scale = o.scale;
    this.r = MANNEQUIN.RADIUS * o.scale;
    this.h = MANNEQUIN.HEIGHT * o.scale;
    this.onGround = true;
    this.hp = this.maxHp = o.hp;
    this.walk = o.walk;
    this.run = o.run;
    this.dmg = o.dmg;
    this.type = o.type;
    this.state = 'frozen';
    this.wakeTimer = o.wake;
    this.wakeDist = o.wakeDist;
    this.side = Math.random() < 0.5 ? 1 : -1;
    this.phase = Math.random() * 10;
    this.attackCd = 0.6;
    this.attackT = 0;
    this.stuckT = 0;
    this.lastPos = this.pos.clone();
    this.path = null;
    this.leaveT = 0;
    this.onRamp = false;
    this.navT = Math.random() * 0.5;
    this.pathGoal = null;
    this.pi = 0;
    this.pathLv = -1;
    this.facing = o.facing != null ? o.facing : Math.random() * 6.28;
    this.flash = 0;
    this.headTilt = rand(-0.3, 0.3);
    this.tiltT = 0;
    this.dead = false;
    this.lastStep = 0;
    this.knockT = 0;
    this.tilt = 0;
    this.stunT = 0;
    this.scatterT = 0;
    this.searchT = 0;
    this.lastKnown = null;
    this.seen = false;
    this.meleePend = false;
    this.throwCd = 1.2 + Math.random();
    this.eliteCd = 2.4;
    this.shield = 0;
    this.shielded = false;
    this._hitMeta = null;
    this.build();
    if (this.type === 'big' || this.type === 'elite') this.shield = this.maxHp * 0.28;
    if (o.shielded) {
      this.shielded = true;
      this.shield = Math.max(this.shield, this.maxHp * 0.35);
    }
    if (this.shield > 0) this.addShieldRing();
    this.setEmissive(0);
    this.pose(Math.floor(Math.random() * 5));
    this.sync();
    scene.add(this.root);
  }
  build() {
    const big = this.type === 'big',
      fast = this.type === 'fast';
    const skinHex = big ? 0x2a2830 : fast ? pick(FAST_SKINS) : pick(SKINS);
    const skin = sharedManneMat('skin:' + this.type + ':' + skinHex, () =>
      new THREE.MeshStandardMaterial({
        color: skinHex,
        roughness: big ? 0.1 : 0.15,
        metalness: 0.0,
        envMap: MANNE_ENV,
        envMapIntensity: big ? 1.6 : 1.1,
      }),
    );
    const chrome = sharedManneMat('chrome:' + (big ? 'big' : 'n'), () =>
      new THREE.MeshStandardMaterial({
        color: big ? 0xffd27a : 0xe6eaf2,
        roughness: 0.16,
        metalness: 1.0,
        envMap: MANNE_ENV,
        envMapIntensity: 1.7,
      }),
    );
    const seam = sharedManneMat('seam:' + (big ? 'big' : 'n'), () =>
      new THREE.MeshStandardMaterial({
        color: big ? 0x8a8090 : 0x6a6274,
        roughness: 0.45,
        envMap: MANNE_ENV,
        envMapIntensity: 0.4,
      }),
    );
    this.skinHex = skin.color.getHex();
    const r0 = Math.random(),
      dressed = big || (fast ? r0 < 0.6 : r0 < 0.55),
      pantsOn = dressed && (big || Math.random() < 0.6);
    const shirtHex = dressed ? pick(CLOTH) : 0;
    const pantsHex = pantsOn ? pick(PANTS) : 0;
    const shirt = dressed
      ? sharedManneMat('cloth:' + shirtHex, () => new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.7 }))
      : skin;
    const pants = pantsOn
      ? sharedManneMat('pants:' + pantsHex, () => new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.75 }))
      : skin;
    this.mats = [skin, chrome, seam];
    if (shirt !== skin) this.mats.push(shirt);
    if (pants !== skin) this.mats.push(pants);
    const parts = (this.parts = []);
    const P = (this.P = {});
    const add = (parent, geo, mat, x, y, z, part, sx, sy, sz, cast, kind) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (sx) m.scale.set(sx, sy, sz);
      m.castShadow = !!cast;
      m.receiveShadow = true;
      m.userData.part = part || 'body';
      if (kind) m.userData.kind = kind;
      parent.add(m);
      parts.push(m);
      return m;
    };
    const J = (parent, x, y, z, s) =>
      add(parent, MG.joint, chrome, x, y, z, 'body', s, s, s, false, 'joint');
    const ring = (parent, x, y, z, r, rx = Math.PI / 2) => {
      const m = add(parent, MG.seam, seam, x, y, z, 'body', r, r, r, false, 'seam');
      m.rotation.x = rx;
      return m;
    };
    const root = (this.root = new THREE.Group());
    root.rotation.order = 'YXZ';
    const hips = (P.hips = new THREE.Group());
    hips.position.y = 0.98;
    root.add(hips);
    add(hips, MG.pelvis, pants, 0, 0, 0, 'body', 0.95, 1, 0.8, false).rotation.z = Math.PI / 2;
    const torso = (P.torso = new THREE.Group());
    torso.position.y = 0.06;
    hips.add(torso);
    add(torso, MG.chest, shirt, 0, 0.28, 0, 'body', 1.25, 1, 0.75, true);
    ring(torso, 0, 0.02, 0, 0.13);
    add(torso, MG.neck, skin, 0, 0.58, 0);
    ring(torso, 0, 0.53, 0, 0.052);
    const head = (P.head = new THREE.Group());
    head.position.y = 0.63;
    torso.add(head);
    add(head, MG.head, skin, 0, 0.13, 0, 'head', 0.82, 1.16, 0.92, true);
    J(head, 0, -0.01, 0, 0.75); // smooth faceless egg head on a ball neck joint
    for (const sd of [-1, 1]) {
      const sh = new THREE.Group();
      sh.position.set(sd * 0.25, 0.46, 0);
      torso.add(sh);
      J(sh, 0, 0, 0, 1.05);
      add(sh, MG.upper, shirt, 0, -0.16, 0);
      ring(sh, 0, -0.07, 0, 0.05);
      const el = new THREE.Group();
      el.position.y = -0.32;
      sh.add(el);
      J(el, 0, 0, 0, 0.8);
      add(el, MG.fore, skin, 0, -0.14, 0);
      J(el, 0, -0.28, 0, 0.55);
      add(el, MG.hand, skin, 0, -0.36, 0.005, 'body', 1, 1, 0.55);
      const hp = new THREE.Group();
      hp.position.set(sd * 0.1, -0.06, 0);
      hips.add(hp);
      J(hp, 0, -0.03, 0, 1.25);
      add(hp, MG.thigh, pants, 0, -0.23, 0, 'body', 0, 0, 0, true);
      ring(hp, 0, -0.1, 0, 0.072);
      const kn = new THREE.Group();
      kn.position.y = -0.45;
      hp.add(kn);
      J(kn, 0, 0, 0, 1.0);
      add(kn, MG.shin, pants, 0, -0.22, 0, 'body', 0, 0, 0, true);
      J(kn, 0, -0.42, 0, 0.62);
      add(kn, MG.foot, skin, 0, -0.47, 0.05).rotation.x = Math.PI / 2;
      const k = sd < 0 ? 'l' : 'r';
      P[k + 'Sh'] = sh;
      P[k + 'El'] = el;
      P[k + 'Hip'] = hp;
      P[k + 'Kn'] = kn;
      if (sd > 0) P.rWrist = el;
    }
    // store display stand: chrome rod into the back of the pelvis, round base plate
    add(hips, MG.cap, chrome, 0, -0.06, -0.11, 'body', 1, 1, 1, false, 'stand').rotation.x = 0.1;
    add(hips, MG.rod, chrome, 0, -0.52, -0.16, 'body', 1, 0.92, 1, false, 'stand').rotation.x = 0.1;
    add(hips, MG.base, chrome, 0, -0.962, -0.21, 'body', 1, 1, 1, true, 'stand');
    // price tag on some of them
    if (Math.random() < 0.3 || this.forceTag) {
      const tm = new THREE.MeshStandardMaterial({
        map: pick(TAGTEX),
        roughness: 0.6,
        side: THREE.DoubleSide,
      });
      this.mats.push(tm);
      if (Math.random() < 0.5) {
        add(P.rWrist, MG.string, seam, 0.0, -0.33, 0.05, 'body', 1, 0.06, 1, false, 'tag');
        add(P.rWrist, MG.tag, tm, 0.0, -0.41, 0.055, 'body', 1, 1, 1, false, 'tag');
      } else {
        add(torso, MG.string, seam, 0.07, 0.43, 0.13, 'body', 1, 0.05, 1, false, 'tag');
        add(torso, MG.tag, tm, 0.07, 0.36, 0.135, 'body', 1, 1, 1, false, 'tag');
      }
    }
    // generous invisible hit volumes (parented to root, not part of debris)
    this.hits = [];
    const hv = (geo, y, part) => {
      const m = new THREE.Mesh(geo, hitMat);
      m.position.y = y;
      m.visible = false;
      m.userData.enemy = this;
      m.userData.part = part;
      root.add(m);
      this.hits.push(m);
      return m;
    };
    this.hBody = hv(HG.body, 1.22, 'body');
    this.hLegs = hv(HG.legs, 0.4, 'body');
    this.hHead = hv(HG.head, 1.8, 'head');
  }
  addShieldRing() {
    const m = new THREE.Mesh(
      MG.seam,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0x3ff0ff).multiplyScalar(1.8),
        transparent: true,
        opacity: 0.7,
        toneMapped: false,
      }),
    );
    m.scale.set(0.42, 0.42, 0.42);
    m.rotation.x = Math.PI / 2;
    m.position.y = 1.15;
    m.userData.kind = 'shield';
    this.root.add(m);
    this.shieldMesh = m;
  }
  resetJoints() {
    const P = this.P;
    for (const k of ['lSh', 'rSh', 'lEl', 'rEl', 'lHip', 'rHip', 'lKn', 'rKn', 'torso', 'head'])
      P[k].rotation.set(0, 0, 0);
    P.hips.position.y = 0.98;
  }
  pose(i) {
    const P = this.P;
    this.resetJoints();
    if (i === 0) {
      P.lSh.rotation.z = -0.15;
      P.rSh.rotation.z = 0.15;
    } else if (i === 1) {
      P.lSh.rotation.z = -0.7;
      P.lEl.rotation.z = 1.7;
      P.rSh.rotation.z = 0.1;
      P.head.rotation.y = 0.5;
    } else if (i === 2) {
      P.rSh.rotation.z = 2.6;
      P.rEl.rotation.z = 0.5;
      P.lSh.rotation.z = -0.2;
      P.head.rotation.z = 0.25;
    } else if (i === 3) {
      P.lSh.rotation.x = -0.9;
      P.rSh.rotation.x = -0.3;
      P.lEl.rotation.x = -0.9;
      P.lHip.rotation.x = -0.25;
      P.rHip.rotation.x = 0.1;
      P.torso.rotation.y = 0.3;
    } else {
      P.lSh.rotation.z = -0.6;
      P.lEl.rotation.z = 1.8;
      P.rSh.rotation.z = 0.6;
      P.rEl.rotation.z = -1.8;
      P.lHip.rotation.z = -0.1;
      P.rHip.rotation.z = 0.1;
      P.head.rotation.x = -0.15;
    }
  }
  sync() {
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.facing;
    this.root.rotation.x = this.tilt;
    this.root.scale.setScalar(this.scale);
    const d = Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z),
      s = 1 + clamp((d - 25) / 100, 0, 1) * 0.9;
    this.hBody.scale.set(s, 1, s);
    this.hLegs.scale.set(s, 1, s);
    this.hHead.scale.setScalar(s);
  }
  setEmissive(v) {
    const b = 0.02;
    if (v > 0) {
      if (!this.flashMats) {
        this.flashMats = this.mats.map((m) => {
          const c = m.clone();
          c.userData.shared = false;
          return c;
        });
        const swap = new Map(this.mats.map((m, i) => [m, this.flashMats[i]]));
        for (const mesh of this.parts) if (swap.has(mesh.material)) mesh.material = swap.get(mesh.material);
      }
      for (const m of this.flashMats) m.emissive.setRGB(b + v, b + v * 0.55, b + v * 0.95);
    } else if (this.flashMats) {
      const swap = new Map(this.flashMats.map((m, i) => [m, this.mats[i]]));
      for (const mesh of this.parts) if (swap.has(mesh.material)) mesh.material = swap.get(mesh.material);
      for (const m of this.flashMats) m.dispose();
      this.flashMats = null;
    }
  }
  wake() {
    if (this.state !== 'frozen') return;
    this.state = 'waking';
    this.wakeT = MANNEQUIN.WAKE_TIME;
    const cv = clamp(1 - this.pos.distanceTo(player.pos) / 30, 0, 1);
    if (typeof enemyCue === 'function') enemyCue(this, 'creak', cv);
    else SFX.creak(cv);
  }
  hit(dmg, head, dir, imp = 1) {
    if (this.dead) return;
    const meta = this._hitMeta || {};
    const lancer = meta.id === 'sniper';
    if (
      lancer &&
      (this.type === 'big' || this.type === 'elite' || this.shield > 0 || this.shielded)
    )
      dmg *= 1.7;
    if (this.shield > 0 && !lancer) {
      this.shield -= dmg;
      this.flash = 0.06;
      this.setEmissive(0.4);
      if (this.state === 'frozen') this.wake();
      if (this.shield > 0) {
        if (this.shieldMesh)
          this.shieldMesh.material.opacity = 0.25 + 0.5 * (this.shield / (this.maxHp * 0.35));
        return;
      }
      dmg = -this.shield;
      this.shield = 0;
      if (this.shieldMesh) this.shieldMesh.visible = false;
      if (dmg <= 0) return;
    } else if (lancer && this.shield > 0) {
      this.shield = 0;
      if (this.shieldMesh) this.shieldMesh.visible = false;
    }
    this._hpBefore = this.hp;
    this.hp -= dmg;
    this.flash = 0.06;
    this.setEmissive(0.35);
    if (this.state === 'frozen') this.wake();
    this.vel.x += (dir.x * (head ? 1.2 : 2.0) * imp) / this.scale;
    this.vel.z += (dir.z * (head ? 1.2 : 2.0) * imp) / this.scale;
    this.headTilt = rand(-0.6, 0.6);
    if (this.hp <= 0) this.die(dir, head, imp);
  }
  knock(dir, t) {
    if (this.dead) return;
    this.knockT = t;
    this.knockMax = t;
    this.state = this.state === 'frozen' ? 'hunt' : this.state;
    this.vel.x += dir.x * MANNEQUIN.KNOCK_PUSH;
    this.vel.z += dir.z * MANNEQUIN.KNOCK_PUSH;
    this.vel.y = MANNEQUIN.KNOCK_POP;
    this.onGround = false;
    this.tiltDir = Math.random() < 0.5 ? -1 : 1;
  }
  die(dir, head, imp = 1) {
    this.dead = true;
    this.root.updateMatrixWorld(true);
    const group = { meshes: [], vel: [], av: [], floor: this.pos.y, life: 5, mats: this.mats };
    for (const m of this.parts) {
      scene.attach(m);
      group.meshes.push(m);
      const isHead = m.userData.part === 'head',
        k = (isHead && head ? 3.5 : 1) * imp;
      group.vel.push(
        new V3(
          dir.x * rand(0.5, 3) * k + rand(-1.2, 1.2),
          rand(0.5, 3) * (isHead && head ? 1.6 : 1) * (0.7 + imp * 0.5),
          dir.z * rand(0.5, 3) * k + rand(-1.2, 1.2),
        ),
      );
      group.av.push(new V3(rand(-9, 9), rand(-9, 9), rand(-9, 9)));
    }
    this.setEmissive(0);
    const debrisMats = this.mats.map((m) => {
      const c = m.userData.shared ? m.clone() : m;
      c.userData.shared = false;
      c.emissive.setRGB(0, 0, 0);
      return c;
    });
    const swap = new Map(this.mats.map((m, i) => [m, debrisMats[i]]));
    for (const mesh of group.meshes) if (swap.has(mesh.material)) mesh.material = swap.get(mesh.material);
    group.mats = debrisMats;
    debris.push(group);
    scene.remove(this.root);
    const i = enemies.indexOf(this);
    if (i >= 0) enemies.splice(i, 1);
    shootDirty = true;
    const c = this.pos.clone();
    c.y += 1.1 * this.scale;
    popFx(c, this.scale);
    SFX.breakApart(this);
    G.kills++;
    const pts = (head ? 150 : 100) * (this.type === 'big' ? 2 : 1);
    addScore(pts, head ? 'CLEAN HIT +' + pts : 'TARGET DOWN +' + pts);
    comboKill(pts);
    if (this.type === 'big' || this.type === 'elite') scatterNearBig(this);
    const meta = this._hitMeta || {};
    const pick = typeof diffNow === 'function' ? diffNow().pick : 1;
    const weakened = this._hpBefore != null && this._hpBefore / this.maxHp < 0.5;
    const closeScatter = meta.id === 'shotgun' && meta.dist != null && meta.dist <= 6;
    if (closeScatter || (head && weakened))
      spawnPickup('health', this.pos.x, this.pos.y, this.pos.z, 30);
    else {
      const r = Math.random();
      if (r < 0.13 * pick) spawnPickup('health', this.pos.x, this.pos.y, this.pos.z, 30);
      else if (r < 0.3 * pick) spawnPickup('ammo', this.pos.x, this.pos.y, this.pos.z, 30);
    }
  }
  // multi-floor routing: same floor -> the player; otherwise walk to the nearest connector (escalator / stairs) that leads toward the player's floor,
  // ride it, and re-plan on arrival. While on a connector keep climbing (or descending) according to where the player is.
  pathTarget() {
    const ef = floorIdx(this.pos.y),
      pf = nearFloor(player.pos.y),
      c0 = connAt(this.pos);
    if (c0) return pf >= c0.fb ? c0.hi : c0.lo;
    if (ef < 0) {
      if (this.conn) return this.connUp ? this.conn.hi : this.conn.lo;
      return player.pos;
    }
    if (ef === pf) {
      this.conn = null;
      return player.pos;
    }
    const up = pf > ef;
    if (!this.conn || this.connFloor !== ef || this.connUp !== up) {
      let best = null,
        bd = 1e9;
      for (const c of CONNS) {
        if (up ? c.fa !== ef : c.fb !== ef) continue;
        const en = up ? c.lo : c.hi,
          ex = up ? c.hi : c.lo,
          pen = c === this.avoidConn ? 25 : 0,
          d = d2D(this.pos, en) + 0.6 * d2D(ex, player.pos) + pen;
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      this.conn = best;
      this.connFloor = ef;
      this.connUp = up;
    }
    const c = this.conn;
    if (!c) return player.pos;
    const en = up ? c.lo : c.hi,
      ex = up ? c.hi : c.lo;
    // Commit to riding the flight only once inside the tread channel or aligned in front of its mouth
    if (
      inZ(this.pos, c.inner || c.zone) ||
      (d2D(this.pos, en) < 1.35 && connAligned(this.pos, c, this.r))
    )
      return ex;
    return en;
  }
  navGoal(tgt, dt) {
    const lv = floorIdx(this.pos.y);
    if (lv < 0 || Math.abs(tgt.y - FLOORS[lv]) > 1.5 || connAt(this.pos)) {
      this.path = null;
      return tgt;
    }
    const avoidRamps = !this.conn;
    this.navT -= dt;
    const moved = this.pathGoal
      ? Math.hypot(this.pathGoal.x - tgt.x, this.pathGoal.z - tgt.z)
      : 1e9;
    if (this.navT <= 0 || moved > 6 || this.pathLv !== lv) {
      this.navT = 0.5 + Math.random() * 0.4;
      this.pathLv = lv;
      this.pathGoal = new V3(tgt.x, tgt.y, tgt.z);
      const dd = Math.hypot(tgt.x - this.pos.x, tgt.z - this.pos.z);
      if (dd < 18 && lineFree(this.pos.x, this.pos.z, tgt.x, tgt.z, this.pos.y, this.r, avoidRamps))
        this.path = null;
      else {
        this.path = navPath(lv, this.pos.x, this.pos.z, tgt.x, tgt.z);
        this.pi = 0;
      }
    }
    if (!this.path) return tgt;
    while (
      this.pi < this.path.length - 1 &&
      Math.hypot(this.path[this.pi].x - this.pos.x, this.path[this.pi].z - this.pos.z) < 1.5
    )
      this.pi++;
    // skip ahead when the later node is directly reachable
    for (let k = Math.min(this.path.length - 1, this.pi + 4); k > this.pi; k--) {
      const n = this.path[k];
      if (
        Math.hypot(n.x - this.pos.x, n.z - this.pos.z) < 9 &&
        lineFree(this.pos.x, this.pos.z, n.x, n.z, this.pos.y, this.r + 0.1, avoidRamps)
      ) {
        this.pi = k;
        break;
      }
    }
    return this.pi >= this.path.length - 1 ? tgt : this.path[this.pi];
  }
  unstick() {
    if (!blocked(this.pos.x, this.pos.z, this.pos.y, this.pos.y + this.h, this.r)) return false;
    for (const rad of [0.16, 0.34, 0.58, 0.88, 1.25, 1.7]) {
      for (let k = 0; k < 12; k++) {
        const ang = (k / 12) * Math.PI * 2,
          tx = this.pos.x + Math.cos(ang) * rad,
          tz = this.pos.z + Math.sin(ang) * rad;
        if (
          !blocked(tx, tz, this.pos.y, this.pos.y + this.h, this.r) &&
          Math.abs(groundAt(tx, tz, this.pos.y, this.r) - this.pos.y) < 0.65
        ) {
          this.pos.x = tx;
          this.pos.z = tz;
          return true;
        }
      }
    }
    return false;
  }
  steer(tx, tz, onFlight) {
    const base = Math.atan2(tx, tz),
      probe = onFlight ? 0.42 : 0.9,
      feetY = onFlight ? this.pos.y + 0.25 : this.pos.y;
    // If recovering from a prop/kiosk block, prefer tangent angles on this.side first to prevent oscillation
    const fwd =
      this.slideT > 0 && !onFlight
        ? [0.9, 1.35, 0.45, 0, -0.9, -1.35, -0.45]
        : [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4];
    for (const a of fwd) {
      const ang = base + a * this.side,
        sx = Math.sin(ang),
        sz = Math.cos(ang);
      if (
        !blocked(
          this.pos.x + sx * probe,
          this.pos.z + sz * probe,
          feetY,
          this.pos.y + this.h,
          this.r,
        )
      )
        return [sx, sz];
    }
    // Tighter tangent probe for wide flat faces (photo booths, kiosks, planters) before reversing
    if (!onFlight) {
      for (const a of [0.9, -0.9, 1.35, -1.35, 1.62, -1.62]) {
        const ang = base + a * this.side,
          sx = Math.sin(ang),
          sz = Math.cos(ang);
        if (
          !blocked(this.pos.x + sx * 0.5, this.pos.z + sz * 0.5, feetY, this.pos.y + this.h, this.r)
        )
          return [sx, sz];
      }
    }
    for (const a of [2.0, -2.0, 2.7, -2.7]) {
      const ang = base + a * this.side,
        sx = Math.sin(ang),
        sz = Math.cos(ang);
      if (
        !blocked(
          this.pos.x + sx * probe,
          this.pos.z + sz * probe,
          feetY,
          this.pos.y + this.h,
          this.r,
        )
      )
        return [sx, sz];
    }
    return [tx, tz];
  }
  update(dt) {
    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash <= 0) this.setEmissive(0);
    }
    this.attackCd -= dt;
    if (this.leaveT > 0) this.leaveT -= dt;
    const dx = player.pos.x - this.pos.x,
      dz = player.pos.z - this.pos.z,
      dist = Math.hypot(dx, dz),
      dy = player.pos.y - this.pos.y;
    if (this.stunT > 0) this.stunT -= dt;
    if (this.scatterT > 0) this.scatterT -= dt;
    if (this.knockT > 0) this.updateKnockback(dt);
    else if (this.state === 'frozen') this.updateFrozen(dt, dist, dy);
    else if (this.state === 'waking') this.updateWaking(dt, dx, dz);
    else if (this.stunT > 0) this.standStill(dt);
    else if (this.type === 'ranged') this.updateRanged(dt, dx, dz, dist, dy);
    else if (this.type === 'elite') this.updateElite(dt, dx, dz, dist, dy);
    else this.updateHunt(dt, dx, dz, dist, dy);
  }
  // gravity plus collision-resolved movement
  fallAndMove(dt) {
    this.unstick();
    this.vel.y -= GRAVITY * dt;
    moveEntity(this, dt);
  }
  // shared by the statue states (frozen / waking): bleed off sideways velocity, fall, move and refresh the mesh
  standStill(dt) {
    this.vel.x *= MANNEQUIN.IDLE_DAMP;
    this.vel.z *= MANNEQUIN.IDLE_DAMP;
    this.fallAndMove(dt);
    this.sync();
  }
  updateKnockback(dt) {
    this.knockT -= dt;
    const up = this.knockT < MANNEQUIN.KNOCK_RISE_AT,
      target = up ? 0 : -MANNEQUIN.KNOCK_TILT * (this.tiltDir || 1);
    this.tilt += (target - this.tilt) * Math.min(1, dt * (up ? 5 : 12));
    const damp = Math.exp(-MANNEQUIN.KNOCK_DAMP * dt);
    this.vel.x *= damp;
    this.vel.z *= damp;
    this.fallAndMove(dt);
    this.sync();
    if (this.knockT <= 0) this.tilt = 0;
  }
  updateFrozen(dt, dist, dy) {
    this.wakeTimer -= dt;
    if (this.wakeTimer <= 0 || (dist < this.wakeDist && Math.abs(dy) < 3)) this.wake();
    this.standStill(dt);
  }
  updateWaking(dt, dx, dz) {
    this.wakeT -= dt;
    this.facing = turnTo(this.facing, Math.atan2(dx, dz), dt * 7);
    if (Math.random() < 0.3) {
      this.P.head.rotation.z = rand(-0.5, 0.5);
      this.P.torso.rotation.y = rand(-0.3, 0.3);
    }
    if (this.wakeT <= 0) this.state = 'hunt';
    this.standStill(dt);
  }
  // hit the player when close enough and the swing is off cooldown
  tryMelee(dx, dz, dist, dy) {
    if (this.meleePend && this.attackT <= 0) {
      this.meleePend = false;
      if (dist < MANNEQUIN.MELEE_RANGE + 0.15 && Math.abs(dy) < 1.3)
        damagePlayer(this.dmg, dx / (dist || 1), dz / (dist || 1));
    }
    if (
      dist < MANNEQUIN.MELEE_RANGE &&
      Math.abs(dy) < 1.3 &&
      this.attackCd <= 0 &&
      !this.meleePend
    ) {
      this.attackCd = MANNEQUIN.MELEE_COOLDOWN * (typeof diffMul === 'function' ? diffMul('atk') : 1);
      this.attackT = MANNEQUIN.MELEE_WINDUP;
      this.meleePend = true;
      this.flash = MANNEQUIN.MELEE_WINDUP;
      this.setEmissive(0.55);
      if (typeof enemyCue === 'function') enemyCue(this, 'swing', 1);
      else SFX.swing(1);
    }
  }
  updateHunt(dt, dx, dz, dist, dy) {
    if (typeof meleeHunters === 'function' && meleeHunters() > MELEE_CAP) {
      const closer = enemies.filter(
        (o) =>
          o !== this &&
          !o.dead &&
          o.type !== 'ranged' &&
          o.type !== 'elite' &&
          !o.boss &&
          o.pos.distanceTo(player.pos) < this.pos.distanceTo(player.pos),
      ).length;
      if (closer >= MELEE_CAP) {
        this.standStill(dt);
        this.facing = turnTo(this.facing, Math.atan2(dx, dz), dt * 4);
        return;
      }
    }
    if (this.scatterT > 0) {
      dx = this.pos.x - player.pos.x;
      dz = this.pos.z - player.pos.z;
    } else if (typeof enemySeesPlayer === 'function' && Math.abs(dy) < 2.4 && !connAt(this.pos)) {
      if (enemySeesPlayer(this)) {
        this.seen = true;
        this.lastKnown = player.pos.clone();
        this.searchT = 0;
      } else if (this.lastKnown) {
        this.seen = false;
        this.searchT += dt;
        if (this.searchT > 4.5) {
          this.lastKnown = null;
          this.seen = true;
        } else {
          dx = this.lastKnown.x - this.pos.x;
          dz = this.lastKnown.z - this.pos.z;
          dist = Math.hypot(dx, dz);
          dy = this.lastKnown.y - this.pos.y;
        }
      }
    }
    const tgt0 = this.seen === false && this.lastKnown ? this.lastKnown : this.pathTarget(),
      tgt = this.navGoal(tgt0, dt),
      c0 = connAt(this.pos),
      onFlight =
        !!c0 ||
        (!!this.conn &&
          d2D(this.pos, this.connUp ? this.conn.lo : this.conn.hi) < 2.0 &&
          connAligned(this.pos, this.conn, this.r));
    this.onRamp = onFlight;
    let tx = tgt.x - this.pos.x,
      tz = tgt.z - this.pos.z,
      tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    // Keep mannequins centered inside stair/escalator channels so they never snag on balustrades
    if (c0 && c0.center != null) {
      const lat = c0.axis === 'z' ? this.pos.x : this.pos.z,
        off = c0.center - lat;
      if (Math.abs(off) > 0.2) {
        const pull = clamp(off * 0.6, -0.7, 0.7);
        if (c0.axis === 'z') tx += pull;
        else tz += pull;
      }
    }
    const sepScale = onFlight ? 0.35 : 1.5;
    for (const o of enemies) {
      if (o === this) continue;
      const ox = this.pos.x - o.pos.x,
        oz = this.pos.z - o.pos.z,
        d2 = ox * ox + oz * oz,
        rr2 = (this.r + o.r) * 1.6;
      if (d2 < rr2 * rr2 && d2 > 1e-5 && Math.abs(this.pos.y - o.pos.y) < 1.5) {
        const d = Math.sqrt(d2);
        tx += (ox / d) * (1 - d / rr2) * sepScale;
        tz += (oz / d) * (1 - d / rr2) * sepScale;
      }
    }
    tl = Math.hypot(tx, tz) || 1;
    tx /= tl;
    tz /= tl;
    const [sx, sz] = this.steer(tx, tz, onFlight);
    const same = Math.abs(dy) < 2.2;
    const charging = same && dist < MANNEQUIN.CHARGE_RANGE && Math.abs(dy) < 2.5;
    const far = !charging && dist > MANNEQUIN.FAR_RANGE,
      lurch =
        charging || far || onFlight ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(this.phase * Math.PI));
    let spd =
      (charging ? this.run : far ? this.run * 0.95 : this.walk) *
      lurch *
      (this.attackT > 0 ? 0.3 : 1);
    if (dist < MANNEQUIN.STOP_RANGE && Math.abs(dy) < 1.3) spd = 0;
    const k = 1 - Math.exp(-7 * dt);
    this.vel.x += (sx * spd - this.vel.x) * k;
    this.vel.z += (sz * spd - this.vel.z) * k;
    this.fallAndMove(dt);
    this.facing = turnTo(
      this.facing,
      charging && dist < 3 ? Math.atan2(dx, dz) : Math.atan2(sx, sz),
      dt * (charging ? 9 : 5),
    );
    if (this.slideT > 0) this.slideT -= dt;
    this.stuckT += dt;
    if (this.stuckT > 0.75) {
      if (this.pos.distanceTo(this.lastPos) < 0.35 && spd > 0) {
        this.stuckCount = (this.stuckCount || 0) + 1;
        this.unstick();
        this.side *= -1;
        this.slideT = 0.8;
        this.navT = 0;
        this.path = null;
        if (c0 && c0.center != null) {
          // Recenter on the stair/escalator tread if clipped on a lip or side
          const lat = c0.axis === 'z' ? this.pos.x : this.pos.z,
            stepLat = clamp(c0.center - lat, -0.45, 0.45);
          if (c0.axis === 'z') {
            if (!blocked(this.pos.x + stepLat, this.pos.z, this.pos.y, this.pos.y + this.h, this.r))
              this.pos.x += stepLat;
          } else {
            if (!blocked(this.pos.x, this.pos.z + stepLat, this.pos.y, this.pos.y + this.h, this.r))
              this.pos.z += stepLat;
          }
          if (this.onGround && this.stuckCount >= 2) this.vel.y = 4.2;
        } else {
          if (this.conn && this.stuckCount >= 3) {
            this.avoidConn = this.conn;
            this.conn = null;
            this.stuckCount = 0;
          } else if (this.onGround) {
            this.vel.y = 4.5;
          }
        }
      } else {
        this.stuckCount = 0;
      }
      this.lastPos.copy(this.pos);
      this.stuckT = 0;
    }
    this.tryMelee(dx, dz, dist, dy);
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.phase += dt * (0.6 + hs * 0.9);
    if (Math.floor(this.phase) !== this.lastStep) {
      this.lastStep = Math.floor(this.phase);
      const cv = clamp(1 - dist / 18, 0, 1) * (this.type === 'big' ? 1.6 : 1);
      if (typeof enemyCue === 'function') enemyCue(this, 'step', cv);
      else SFX.clack(cv);
    }
    this.animate(dt, charging);
    this.sync();
  }
  animate(dt, charging) {
    const P = this.P;
    this.resetJoints();
    this.tiltT -= dt;
    if (this.tiltT <= 0) {
      this.tiltT = rand(0.4, 1.8);
      this.headTilt = rand(-0.45, 0.45);
    }
    const ph = charging ? this.phase : Math.floor(this.phase * 5) / 5,
      sw = Math.sin(ph * Math.PI);
    P.lHip.rotation.x = -sw * 0.65;
    P.rHip.rotation.x = sw * 0.65;
    P.lKn.rotation.x = Math.max(0, sw) * 0.9;
    P.rKn.rotation.x = Math.max(0, -sw) * 0.9;
    P.hips.position.y = 0.98 - Math.abs(sw) * 0.03;
    P.head.rotation.z = this.headTilt;
    if (this.attackT > 0) {
      this.attackT -= dt;
      const s = 1 - this.attackT / MANNEQUIN.MELEE_WINDUP;
      P.rSh.rotation.x = -2.7 + s * 2.4;
      P.lSh.rotation.x = -1.5;
      P.rEl.rotation.x = -0.3;
      P.torso.rotation.x = 0.25;
      P.torso.rotation.y = -0.4 + s * 0.8;
    } else if (charging) {
      P.lSh.rotation.set(-1.45 + sw * 0.15, 0, -0.08);
      P.rSh.rotation.set(-1.45 - sw * 0.15, 0, 0.08);
      P.lEl.rotation.x = -0.25;
      P.rEl.rotation.x = -0.25;
      P.torso.rotation.x = 0.28;
    } else {
      P.lSh.rotation.set(sw * 0.5, 0, -0.1);
      P.rSh.rotation.set(-sw * 0.5, 0, 0.1);
      P.lEl.rotation.x = -0.2;
      P.rEl.rotation.x = -0.2;
      P.torso.rotation.x = 0.06;
      P.torso.rotation.z = Math.sin(ph * 0.5) * 0.08;
    }
  }
  updateRanged(dt, dx, dz, dist, dy) {
    this.facing = turnTo(this.facing, Math.atan2(dx, dz), dt * 5);
    this.throwCd -= dt;
    this.standStill(dt);
    const sees = typeof enemySeesPlayer === 'function' ? enemySeesPlayer(this) : true;
    if (sees && dist < 28 && dist > 4 && this.throwCd <= 0 && Math.abs(dy) < 8) {
      this.throwCd = (2.4 + Math.random() * 0.8) * (typeof diffMul === 'function' ? diffMul('ranged') : 1);
      this.attackT = 0.4;
      this.flash = 0.4;
      this.setEmissive(0.6);
      const from = new V3(this.pos.x, this.pos.y + 1.45 * this.scale, this.pos.z);
      const aim = new V3(player.pos.x, player.pos.y + 1.15, player.pos.z);
      if (typeof spawnBolt === 'function') spawnBolt(from, aim, this.dmg * 0.7);
      if (typeof enemyCue === 'function') enemyCue(this, 'swing', 0.8);
    }
    if (this.attackT > 0) this.attackT -= dt;
    this.animate(dt, false);
    this.sync();
  }
  updateElite(dt, dx, dz, dist, dy) {
    this.updateHunt(dt, dx, dz, dist, dy);
    this.eliteCd -= dt;
    if (this.eliteCd <= 0 && dist < 12 && Math.abs(dy) < 2) {
      this.eliteCd = 5.5;
      this.flash = 1.15;
      this.setEmissive(0.7);
      this.eliteWind = 1.15;
    }
    if (this.eliteWind > 0) {
      this.eliteWind -= dt;
      this.setEmissive(0.35 + 0.4 * Math.sin(G.time * 18));
      if (this.eliteWind <= 0 && typeof eliteSlam === 'function') eliteSlam(this);
    }
  }
}
// ---- Solid mannequins. Each live mannequin is a vertical cylinder (radius e.r, feet pos.y .. pos.y+h). ----
// The player is pushed out along the contact normal (position correction) and the velocity component INTO the mannequin is removed,
// so the remaining tangential velocity slides around it. Dead/shattered mannequins are removed from `enemies`, so they stop blocking.
const MQ_SKIN = 0.004; // tiny extra gap so we end the frame just outside contact (no re-penetration jitter)
function collidePlayerMannequins() {
  let hit = 0;
  for (let it = 0; it < 3; it++) {
    // a few relaxation passes: handles being wedged between two mannequins
    let any = false;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead || e.state === 'dead') continue;
      const pf = player.pos.y,
        ef = e.pos.y;
      if (pf >= ef + e.h - 0.12 || pf + player.h <= ef + 0.1) continue; // standing on top of / far above or below: no side collision
      let dx = player.pos.x - e.pos.x,
        dz = player.pos.z - e.pos.z;
      const rr = player.r + e.r,
        d2 = dx * dx + dz * dz;
      if (d2 >= rr * rr) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-4) {
        dx = Math.sin(player.yaw + 3.14159);
        dz = Math.cos(player.yaw + 3.14159);
        d = 1;
      } // exactly centred: push backwards
      const nx = dx / d,
        nz = dz / d,
        pen = rr - d + MQ_SKIN;
      any = true;
      hit++;
      // slide: drop the velocity component pointing into the mannequin (relative to its own velocity)
      const rvx = player.vel.x - e.vel.x,
        rvz = player.vel.z - e.vel.z,
        vn = rvx * nx + rvz * nz;
      if (vn < 0) {
        player.vel.x -= vn * nx;
        player.vel.z -= vn * nz;
      }
      // push the player out along the normal, unless that puts them in a wall; then try the wall-sliding components, and as a last resort shove the mannequin instead
      const px = player.pos.x + nx * pen,
        pz = player.pos.z + nz * pen,
        y = player.pos.y,
        hd = y + player.h;
      if (!blocked(px, pz, y, hd, player.r)) {
        player.pos.x = px;
        player.pos.z = pz;
      } else if (!blocked(px, player.pos.z, y, hd, player.r)) player.pos.x = px;
      else if (!blocked(player.pos.x, pz, y, hd, player.r)) player.pos.z = pz;
      else if (!e.boss) {
        const ex = e.pos.x - nx * pen,
          ez = e.pos.z - nz * pen;
        if (!blocked(ex, ez, e.pos.y, e.pos.y + e.h, e.r)) {
          e.pos.x = ex;
          e.pos.z = ez;
        }
      }
    }
    if (!any) break;
  }
  return hit;
}
// mannequins don't pile up: positional relaxation of heavy overlaps (min distance 0.85 * (r1 + r2)); O(n^2) on a handful of live mannequins
function separateMannequins() {
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (a.dead) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (b.dead || Math.abs(a.pos.y - b.pos.y) > 1.5) continue;
      let dx = b.pos.x - a.pos.x,
        dz = b.pos.z - a.pos.z;
      const min = (a.r + b.r) * 0.85,
        d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-4) {
        dx = 1;
        dz = 0;
        d = 1;
      }
      const k = (min - d) * 0.5 * 0.5,
        nx = dx / d,
        nz = dz / d; // half the overlap per frame, split between the pair
      const ax = a.pos.x - nx * k,
        az = a.pos.z - nz * k,
        bx = b.pos.x + nx * k,
        bz = b.pos.z + nz * k;
      if (a.boss || b.boss) {
        const m = a.boss ? b : a,
          s = a.boss ? 1 : -1,
          mx = m.pos.x + s * nx * k * 2,
          mz = m.pos.z + s * nz * k * 2;
        if (!blocked(mx, mz, m.pos.y, m.pos.y + m.h, m.r)) {
          m.pos.x = mx;
          m.pos.z = mz;
        }
        continue;
      }
      if (!blocked(ax, az, a.pos.y, a.pos.y + a.h, a.r)) {
        a.pos.x = ax;
        a.pos.z = az;
      }
      if (!blocked(bx, bz, b.pos.y, b.pos.y + b.h, b.r)) {
        b.pos.x = bx;
        b.pos.z = bz;
      }
    }
  }
}
function updateDebris(dt) {
  for (let i = debris.length - 1; i >= 0; i--) {
    const g = debris[i];
    g.life -= dt;
    for (let k = 0; k < g.meshes.length; k++) {
      const m = g.meshes[k],
        v = g.vel[k],
        av = g.av[k];
      v.y -= 15 * dt;
      m.position.addScaledVector(v, dt);
      m.rotation.x += av.x * dt;
      m.rotation.y += av.y * dt;
      m.rotation.z += av.z * dt;
      if (m.position.y < g.floor + 0.06) {
        m.position.y = g.floor + 0.06;
        v.y *= -0.3;
        v.x *= 0.6;
        v.z *= 0.6;
        av.multiplyScalar(0.6);
      }
    }
    if (g.life < 1.5)
      for (const mt of g.mats) {
        mt.transparent = true;
        mt.opacity = Math.max(0, g.life / 1.5);
      }
    if (g.life <= 0) {
      for (const m of g.meshes) scene.remove(m);
      for (const mt of g.mats) disposeManneMat(mt);
      debris.splice(i, 1);
    }
  }
}
