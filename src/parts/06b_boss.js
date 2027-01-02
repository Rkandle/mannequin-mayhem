// ================= FINAL BOSS: THE COLOSSUS =================
// A giant display mannequin (jointed fiberglass, featureless head, glowing neon seams) that wakes in the food court atrium after level 5.
// It is scaled to the largest height that still clears ground-floor ceilings and the steel fascia under the skybridges (4.85 m), so it can roam the
// ground floor through the wings and main corridors without clipping. Upper floors have the headroom, but the stairs pinch to ~0.6 m at the top
// landing and inter-floor nav is not wired, so it stays on the ground floor. Overpasses stay off its graph. The trailer march state keeps the original 7.6 scale.
// 3 phases; each phase exposes glowing weak points (knees -> shoulders/elbows -> head/chest core) that take full damage, crack and shard off.
// Attacks are always telegraphed (wind-up pose + floor warning + HUD call-out, >= 1.1 s): ground-slam shockwave rings (jump them),
// neon sweep blades thrown at the player's balcony / position (move out of the red zone), and mannequin summons (phases 2-3).
// Solid: it is a (big) cylinder in `enemies`, so collidePlayerMannequins() keeps the player out of it. No gore: it shatters into neon shards.
const BOSS_TRAILER_S = 2.6; // same as BOSS.S so the trailer march and the in-game fight share the 4.81 m body
const BOSS = {
  X: 114,
  Z: 0,
  S: 2.6,
  HP: 4875,
  /* tuned down 25% from the original 6500 */ NAME: 'THE COLOSSUS',
  SUB: 'FLAGSHIP DISPLAY MODEL  ·  FOOD COURT ATRIUM',
  CINE: 7.2,
};
const BOSS_PH = [
  null,
  { at: 1.0, exp: ['lKn', 'rKn'], cad: 5.0, col: 0x3ff0ff, slam: 16, blade: 20, tele: 1.45 },
  {
    at: 0.66,
    exp: ['lSh', 'rSh', 'lEl', 'rEl'],
    cad: 4.3,
    col: 0xff3fb4,
    slam: 18,
    blade: 22,
    tele: 1.35,
  },
  { at: 0.33, exp: ['head', 'core'], cad: 3.8, col: 0xff2a4a, slam: 18, blade: 22, tele: 1.2 },
];
const BOSS_PICKS = [
  [52, 0, 15],
  [52, 0, -15],
  [78, 0, 17],
  [78, 0, -17],
  [60, 5.6, 26],
  [60, 5.6, -26],
  [104, 5.6, 26],
  [104, 5.6, -26],
  [84, 11.2, 26],
  [84, 11.2, -26],
];
let boss = null;
const bossFx = { rings: [], blades: [], warns: [] };
const bossShards = new PS(900, 0.42, THREE.AdditiveBlending, TEX.confetti, 1);
const BHG = {
  box: new THREE.BoxGeometry(1, 1, 1),
  ball: new THREE.SphereGeometry(1, 12, 8),
  core: new THREE.OctahedronGeometry(0.06, 0),
  ringW: new THREE.CylinderGeometry(1, 1, 0.8, 72, 1, true),
  ringF: new THREE.RingGeometry(0.93, 1, 72),
  plane: new THREE.PlaneGeometry(1, 1),
};
const neonMat = (hex, k = 2.2) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
const addMat = (hex, op) =>
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(hex),
    transparent: true,
    opacity: op,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
const BOSS_HUD = {
  el: () => $('bossHud'),
  fill: () => $('bossFill'),
  ph: () => $('bossPhase'),
  card: () => $('bossCard'),
  warn: () => $('bossWarn'),
};
let bossWarnT = 0;
function bossWarn(t) {
  const w = BOSS_HUD.warn();
  if (!w) return;
  w.textContent = t;
  w.style.opacity = '1';
  bossWarnT = 1.6;
}
// ---- boss navigation: its own A* grid (same 2 m cells as the mannequin grid), sized to the boss's BODY ----
// Height is 1.85 * S = 4.81 m, radius 0.3 * S = 0.78 m: the largest uniform scale that walks under F1 slabs (5.1 m) and the visible bridge fascia (4.85 m)
// plus the F1→F2 escalator undersides (4.9 m). That opens the whole ground floor (wings, spine, court, under-bridge corridors). Overpasses stay off the graph;
// the player and ordinary mannequins keep using NAVC / navPath unchanged. Upper floors: bossFitsLevel is ground-only (see comment on the helper).
const BOSS_R = MANNEQUIN.BOSS_RADIUS * BOSS.S,
  BOSS_H = MANNEQUIN.HEIGHT * BOSS.S,
  BOSS_NAV_R = BOSS_R + 0.35,
  BOSS_STEP = 0.85; // it steps over anything lower than 0.85 m (tables, chairs, benches); everything taller blocks it
const BOSS_WALK = 3.3,
  BOSS_ACC = 0.85,
  BOSS_DEC = 1.5,
  BOSS_TURN = 0.6,
  BOSS_STRIDE = 1.8; // m/s (player walks 5.0, sprints 8.2), m/s^2, m/s^2, rad/s, m per footfall (stride scales with the body)
const BOSS_MINION_CAP = 6;
const BOSS_WAVES = [
  { at: 0.75, n: 2, types: [null, null] },
  { at: 0.5, n: 3, types: [null, 'fast', null] },
  { at: 0.25, n: 4, types: [null, 'fast', 'big', null] },
];
const bossFitsLevel = (lv) => lv === 0; // ground floor only. Headroom on F1/F2 would fit (4.81 m < 5.1 m under the slab, 4.85 m under a fascia), but the stairs pinch to ~0.6 m of clearance at the top landing, and escalator climbing is not wired into its pathfinding, so it stays downstairs.
const isOverpassCell = (x, z, lv) => {
  if (!(lv > 0) || !BRIDGES[lv]) return false;
  for (const b of BRIDGES[lv])
    if (x > b[0] - 1 && x < b[1] + 1 && Math.abs(z) <= VZ + 0.5) return true;
  return false;
};
// does a boss body of radius r standing on the ground floor at (x,z) overlap anything solid? (carousel, walls, kiosks, pillars, storefronts, railings/glass, ramps, anything overhead within its height)
function bossBlockedAt(x, z, r) {
  if (Math.hypot(x - CAR_X, z) < r + CAR_R) return true;
  const n = gather(x, z, r);
  for (let i = 0; i < n; i++) {
    const s = NEAR[i];
    if (s.maxY > BOSS_STEP && s.minY < BOSS_H && overl(s, x, z, r)) return true;
  }
  return false;
}
const BN = {
  c: [0, 1, 2].map(() => new Uint8Array(NNX * NNZ)),
  e: [0, 1, 2].map(() => new Int8Array(NNX * NNZ * 8)),
};
const BOSS_NAV_SCRATCH = new NavScratch();
const BOSS_NAV_MAX_ITERS = 9000;
function bossNavFree(lv, ix, iz) {
  if (!bossFitsLevel(lv) || ix < 0 || iz < 0 || ix >= NNX || iz >= NNZ) return false;
  const k = iz * NNX + ix,
    c = BN.c[lv];
  if (!c[k]) {
    const x = NX0 + (ix + 0.5) * NAVS,
      z = NZ0 + (iz + 0.5) * NAVS,
      y0 = FLOORS[lv];
    c[k] =
      isOverpassCell(x, z, lv) ||
      bossBlockedAt(x, z, BOSS_NAV_R) ||
      Math.abs(groundAt(x, z, y0, 0.3) - y0) > 0.25
        ? 2
        : 1;
  }
  return c[k] === 1;
}
function bossNavEdge(lv, cx, cz, dx, dz) {
  const d = (dz + 1) * 3 + dx + 1,
    k = (cz * NNX + cx) * 8 + (d > 4 ? d - 1 : d),
    c = BN.e[lv];
  if (!c[k]) {
    const x = NX0 + (cx + 0.5) * NAVS,
      z = NZ0 + (cz + 0.5) * NAVS;
    let ok = 1;
    for (const t of [0.25, 0.5, 0.75])
      if (bossBlockedAt(x + dx * NAVS * t, z + dz * NAVS * t, BOSS_R + 0.15)) {
        ok = 2;
        break;
      }
    c[k] = ok;
  }
  return c[k] === 1;
}
function bossNearest(lv, ix, iz, R = 12) {
  if (bossNavFree(lv, ix, iz)) return [ix, iz];
  for (let r = 1; r <= R; r++) {
    let best = null,
      bd = 1e9;
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (bossNavFree(lv, ix + dx, iz + dz)) {
          const d = dx * dx + dz * dz;
          if (d < bd) {
            bd = d;
            best = [ix + dx, iz + dz];
          }
        }
      }
    if (best) return best;
  }
  return null;
}
// A* from (ax,az) toward (bx,bz) over boss-walkable cells of floor `lv`. Returns an array of V3 nodes (y = floor height) with .reached = true when the target cell itself was reached;
// if the target is unreachable (other pocket, upper floor, ...) it returns the path to the reachable cell closest to it (reached = false). null = boss has no foothold on this floor.
function bossNavPath(lv, ax, az, bx, bz) {
  if (!bossFitsLevel(lv)) return null;
  const A = navCell(ax, az),
    B = navCell(bx, bz);
  const a = bossNearest(lv, A[0], A[1]);
  if (!a) return null;
  const gx0 = clamp(B[0], 0, NNX - 1),
    gz0 = clamp(B[1], 0, NNZ - 1),
    gnear = bossNearest(lv, gx0, gz0, 3),
    goal = gnear ? gnear[1] * NNX + gnear[0] : -1;
  const res = gridAStar(
    BOSS_NAV_SCRATCH,
    a[1] * NNX + a[0],
    goal,
    gx0,
    gz0,
    (ix, iz) => bossNavFree(lv, ix, iz),
    (cx, cz, dx, dz) => bossNavEdge(lv, cx, cz, dx, dz),
    BOSS_NAV_MAX_ITERS,
    true,
  );
  const out = tracePath(BOSS_NAV_SCRATCH, lv, res.end);
  out.reached = res.found;
  return out;
}
function bossLineFree(x0, z0, x1, z1, r) {
  const d = Math.hypot(x1 - x0, z1 - z0),
    n = Math.ceil(d / 0.8);
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    if (bossBlockedAt(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, r)) return false;
  }
  return true;
}
class Boss extends Mannequin {
  constructor(x, z) {
    super(x, 0, z, {
      scale: BOSS.S,
      hp: BOSS.HP,
      walk: 0,
      run: 0,
      dmg: 0,
      type: 'boss',
      wake: 1e9,
      wakeDist: 0,
      facing: -Math.PI / 2,
    });
    this.boss = true;
    this.r = MANNEQUIN.BOSS_RADIUS * BOSS.S;
    this.h = MANNEQUIN.HEIGHT * BOSS.S;
    this.state = 'intro';
    this.ph = 1;
    this.act = null;
    this.cd = 2.2;
    this.summonT = 6;
    this.headYaw = 1.25;
    this.flare = 0;
    this.lastKinds = [];
    this.dieT = 0;
    this.stats = { slams: 0, blades: 0, summons: 0, broken: 0, steps: 0, waves: 0 };
    this.waveFired = BOSS_WAVES.map(() => false);
    this.dripT = 0;
    this.waveLog = [];
    this.v = 0;
    this.walkAmt = 0;
    this.gait = 0;
    this.stuckT = 0;
    this.nav = {
      path: null,
      pi: 0,
      t: 0,
      mode: 'chase',
      modeT: 0,
      orbit: Math.random() < 0.5 ? 1 : -1,
      roam: null,
      last: new V3(x, 0, z),
      still: 0,
    };
    for (const k of BOSS_PH[1].exp) this.wp[k].exposed = true;
    this.pose(0);
    this.sync();
  }
  build() {
    const skin = new THREE.MeshStandardMaterial({
      color: 0xf1f2f6,
      roughness: 0.12,
      metalness: 0,
      envMap: MANNE_ENV,
      envMapIntensity: 1.3,
    });
    const chrome = new THREE.MeshStandardMaterial({
      color: 0xe6eaf2,
      roughness: 0.15,
      metalness: 1,
      envMap: MANNE_ENV,
      envMapIntensity: 1.7,
    });
    const neon = (this.neon = neonMat(BOSS_PH[1].col)),
      neon2 = (this.neon2 = neonMat(0xff3fb4, 1.8));
    this.mats = [skin, chrome, neon, neon2];
    this.skinMat = skin;
    const parts = (this.parts = []);
    const P = (this.P = {});
    this.wp = {};
    this.hits = [];
    const add = (parent, geo, mat, x, y, z, part, sx, sy, sz, cast) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (sx) m.scale.set(sx, sy, sz);
      m.castShadow = !!cast;
      m.receiveShadow = true;
      m.userData.part = part || 'body';
      parent.add(m);
      parts.push(m);
      return m;
    };
    const ring = (parent, x, y, z, r, mat = neon, rx = Math.PI / 2) => {
      const m = add(parent, MG.seam, mat, x, y, z, 'body', r, r, r * 1.4);
      m.rotation.x = rx;
      return m;
    };
    const hv = (parent, geo, x, y, z, sx, sy, sz, part, wp) => {
      const m = new THREE.Mesh(geo, hitMat);
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      m.visible = false;
      m.userData.enemy = this;
      m.userData.part = part;
      if (wp) m.userData.wp = wp;
      parent.add(m);
      this.hits.push(m);
      return m;
    };
    const WP = (name, parent, x, y, z, s, hitR, hp) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xe6eaf2,
        roughness: 0.15,
        metalness: 1,
        envMap: MANNE_ENV,
        envMapIntensity: 1.7,
        emissive: 0x000000,
      });
      this.mats.push(mat);
      if (name === 'head') {
        mat.color.setHex(0xf1f2f6);
        mat.metalness = 0;
        mat.roughness = 0.12;
        mat.envMapIntensity = 1.3;
      }
      const m =
        name === 'core'
          ? add(parent, BHG.core, mat, x, y, z, 'body', s, s * 1.4, s * 0.6)
          : name === 'head'
            ? add(parent, MG.head, mat, x, y, z, 'body', 0.82, 1.16, 0.92, true)
            : add(parent, MG.joint, mat, x, y, z, 'body', s, s, s);
      const h = hv(
        parent,
        BHG.ball,
        x,
        y,
        z,
        hitR,
        hitR,
        hitR,
        name === 'head' ? 'head' : 'wp',
        name,
      );
      this.wp[name] = {
        name,
        mesh: m,
        mat,
        hit: h,
        hp,
        hp0: hp,
        broken: false,
        exposed: false,
        flash: 0,
      };
      return m;
    };
    const root = (this.root = new THREE.Group());
    root.rotation.order = 'YXZ';
    const hips = (P.hips = new THREE.Group());
    hips.position.y = 0.98;
    root.add(hips);
    add(hips, MG.pelvis, skin, 0, 0, 0, 'body', 0.95, 1, 0.8, true).rotation.z = Math.PI / 2;
    ring(hips, 0, 0.02, 0, 0.115);
    hv(hips, BHG.box, 0, 0, 0, 0.36, 0.2, 0.24, 'body');
    const torso = (P.torso = new THREE.Group());
    torso.position.y = 0.06;
    hips.add(torso);
    add(torso, MG.chest, skin, 0, 0.28, 0, 'body', 1.25, 1, 0.75, true);
    ring(torso, 0, 0.02, 0, 0.13);
    ring(torso, 0, 0.53, 0, 0.055);
    add(torso, BHG.box, neon, 0, 0.27, 0.118, 'body', 0.008, 0.36, 0.006);
    add(torso, BHG.box, neon, 0, 0.27, -0.118, 'body', 0.008, 0.36, 0.006); // front/back mould seams
    for (const sd of [-1, 1]) add(torso, BHG.box, neon, sd * 0.2, 0.3, 0, 'body', 0.006, 0.3, 0.13);
    WP('core', torso, 0, 0.33, 0.125, 1, 0.09, 525);
    hv(torso, BHG.box, 0, 0.28, 0, 0.34, 0.6, 0.24, 'body');
    add(torso, MG.neck, skin, 0, 0.58, 0);
    const head = (P.head = new THREE.Group());
    head.position.y = 0.63;
    torso.add(head);
    WP('head', head, 0, 0.13, 0, 1, 0.15, 675);
    ring(head, 0, 0.115, 0, 0.1, neon2);
    add(head, BHG.box, neon2, 0, 0.14, 0.104, 'body', 0.007, 0.17, 0.008);
    add(head, MG.joint, chrome, 0, -0.01, 0, 'body', 0.75, 0.75, 0.75); // featureless egg head (a weak point in phase 3), one glowing visor-line seam
    for (const sd of [-1, 1]) {
      const k = sd < 0 ? 'l' : 'r';
      const sh = new THREE.Group();
      sh.position.set(sd * 0.25, 0.46, 0);
      torso.add(sh);
      WP(k + 'Sh', sh, 0, 0, 0, 1.15, 0.11, 390);
      this.wp[k + 'Sh'].hit.position.set(sd * 0.02, 0, 0.03);
      add(sh, MG.upper, skin, 0, -0.16, 0, 'body', 0, 0, 0, true);
      ring(sh, 0, -0.07, 0, 0.05);
      hv(sh, BHG.box, 0, -0.16, 0, 0.11, 0.3, 0.11, 'body');
      const el = new THREE.Group();
      el.position.y = -0.32;
      sh.add(el);
      WP(k + 'El', el, 0, 0, 0, 0.95, 0.085, 315);
      add(el, MG.fore, skin, 0, -0.14, 0, 'body', 0, 0, 0, true);
      ring(el, 0, -0.26, 0, 0.038);
      add(el, MG.hand, skin, 0, -0.36, 0.005, 'body', 1, 1, 0.55);
      hv(el, BHG.box, 0, -0.18, 0, 0.1, 0.36, 0.1, 'body');
      const hand = new THREE.Object3D();
      hand.position.y = -0.38;
      el.add(hand);
      P[k + 'Hand'] = hand;
      const hp = new THREE.Group();
      hp.position.set(sd * 0.1, -0.06, 0);
      hips.add(hp);
      add(hp, MG.joint, chrome, 0, -0.03, 0, 'body', 1.25, 1.25, 1.25);
      add(hp, MG.thigh, skin, 0, -0.23, 0, 'body', 0, 0, 0, true);
      ring(hp, 0, -0.1, 0, 0.072);
      hv(hp, BHG.box, 0, -0.23, 0, 0.15, 0.42, 0.15, 'body');
      const kn = new THREE.Group();
      kn.position.y = -0.45;
      hp.add(kn);
      WP(k + 'Kn', kn, 0, 0, 0, 1.2, 0.1, 450);
      add(kn, MG.shin, skin, 0, -0.22, 0, 'body', 0, 0, 0, true);
      ring(kn, 0, -0.38, 0, 0.05);
      add(kn, MG.foot, skin, 0, -0.47, 0.05).rotation.x = Math.PI / 2;
      hv(kn, BHG.box, 0, -0.24, 0, 0.12, 0.46, 0.14, 'body');
      P[k + 'Sh'] = sh;
      P[k + 'El'] = el;
      P[k + 'Hip'] = hp;
      P[k + 'Kn'] = kn;
    }
    // display base: a lit plinth ring under its feet (store display, not a monster)
    const plinth = new THREE.Mesh(MG.base, chrome);
    plinth.position.set(0, 0.0, 0);
    plinth.scale.set(2.2, 1, 2.2);
    root.add(plinth);
    parts.push(plinth);
    plinth.receiveShadow = true;
    const pr = new THREE.Mesh(BHG.ringF, neon2);
    pr.rotation.x = -Math.PI / 2;
    pr.position.y = 0.04;
    pr.scale.setScalar(0.5);
    root.add(pr);
    parts.push(pr);
    this.hBody = this.hits[1];
    this.hLegs = this.hits[0];
    this.hHead = this.wp.head.hit;
  }
  setEmissive(v) {
    this.skinMat.emissive.setRGB(v, v * 0.55, v * 0.95);
  }
  sync() {
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.facing;
    this.root.rotation.x = 0;
    this.root.scale.setScalar(this.scale);
  }
  wake() {}
  knock() {}
  hit(dm, head, dir, imp = 1, obj) {
    if (this.dead || this.state !== 'fight') return;
    const w = obj && obj.userData.wp ? this.wp[obj.userData.wp] : null;
    let mult;
    if (w && w.exposed && !w.broken) {
      mult = w.name === 'head' ? 0.6 : 1;
      w.hp -= dm * mult;
      w.flash = 0.09;
      this.weakHits = (this.weakHits || 0) + 1;
      if (w.hp <= 0) this.breakWP(w, true);
    } else if (!obj && imp > 1)
      mult = 0.45; // plasma mortar splash
    else mult = head ? 0.1 : 0.25; // armoured fiberglass
    this.flash = 0.05;
    this.setEmissive(0.25);
    this.damage(dm * mult);
  }
  damage(v) {
    if (this.state !== 'fight') return;
    this.hp = Math.max(0, this.hp - v);
    this.dealt = (this.dealt || 0) + v;
    while (this.ph < 3 && this.hp <= this.maxHp * BOSS_PH[this.ph + 1].at)
      this.setPhase(this.ph + 1);
    this.checkWaves();
    if (this.hp <= 0) this.defeat();
  }
  wpWorld(w) {
    this.root.updateMatrixWorld(true);
    return w.mesh.getWorldPosition(new V3());
  }
  breakWP(w, byPlayer) {
    if (w.broken) return;
    w.broken = true;
    w.exposed = false;
    this.stats.broken++;
    const p = this.wpWorld(w);
    for (const c of [BOSS_PH[this.ph].col, 0xffffff, 0xff3fb4, 0x3ff0ff])
      bossShards.emit(p, 26, c, 9, 7, 1.6, UPV, 0.6, 1, 0.5);
    for (const col of SHARD_COLS) confetti.emit(p, 10, col, 8, 9, 2.0, UPV, 1.0, 1, 0.6);
    spawnBoom(p, 6, 0.3, BOSS_PH[this.ph].col);
    flashLight(p.clone(), 900, 0.25, BOSS_PH[this.ph].col);
    w.mesh.scale.multiplyScalar(w.name === 'head' ? 0.8 : 0.55);
    w.mat.color.setHex(0x26222c);
    w.mat.metalness = 0.2;
    w.mat.roughness = 0.9;
    w.mat.emissive.setHex(0x3a0818);
    SFX.bossCrack(p.distanceTo(player.pos));
    player.shake = Math.max(player.shake, 0.25);
    if (byPlayer) {
      addScore(500, 'WEAK POINT SHATTERED +500');
      this.damage(this.maxHp * 0.03);
    }
  }
  setPhase(n) {
    const prev = BOSS_PH[this.ph];
    for (const k of prev.exp) if (!this.wp[k].broken) this.breakWP(this.wp[k], false);
    this.ph = n;
    const P = BOSS_PH[n];
    for (const k of P.exp) this.wp[k].exposed = true;
    this.neon.color.setHex(P.col).multiplyScalar(2.4);
    // a phase change interrupts the current attack: drop its floor warning too, otherwise it stays red (life 99)
    if (this.act && this.act.warn) this.act.warn.life = 0;
    this.act = { k: 'stagger', t: 0, tele: 99, dur: 1.8 };
    this.cd = 1.2;
    this.summonT = n === 2 ? 0.5 : 4;
    for (const fy of [0, 5.6, 11.2]) {
      const c = BOSS_PICKS.filter((q) => q[1] === fy);
      const q = c[Math.floor(Math.random() * c.length)];
      spawnPickup('health', q[0], q[1], q[2], 30);
    }
    banner(
      'PHASE ' + n,
      n === 2
        ? 'ITS SHOULDERS AND ELBOWS ARE GLOWING  ·  AIM HIGH'
        : 'ENRAGED  ·  SHOOT THE HEAD AND THE CHEST CORE',
    );
    SFX.bossRoar(n);
    bossWarn(n === 2 ? 'WEAK POINTS MOVED: SHOULDERS + ELBOWS' : 'FINAL PHASE: HEAD + CHEST CORE');
    colossusPhase(n);
  }
  defeat() {
    if (this.state === 'dying') return;
    this.state = 'dying';
    this.dieT = 0;
    if (this.act && this.act.warn) this.act.warn.life = 0;
    this.act = null;
    this.hp = 0;
    for (const w of Object.values(this.wp)) w.exposed = false;
    for (const e of enemies.slice())
      if (e !== this && !e.dead)
        e.die(new V3(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z).normalize(), false, 1);
    clearBossFx();
    banner('DISPLAY MODEL DECOMMISSIONED', 'IT IS COMING APART');
    if (!G.ending) {
      G.ending = { t: 0 };
      const h = BOSS_HUD.el();
      if (h) h.classList.remove('show');
    }
    SFX.bossRoar(4);
    G.bossDefeated = true;
    colossusDefeat();
  }
  shatter() {
    this.dead = true;
    this.root.updateMatrixWorld(true);
    const c = this.pos.clone();
    const group = { meshes: [], vel: [], av: [], floor: this.pos.y, life: 6, mats: this.mats };
    for (const m of this.parts) {
      scene.attach(m);
      group.meshes.push(m);
      const wp = m.getWorldPosition(new V3()),
        d = wp.clone().sub(c);
      d.y = 0;
      const l = d.length() || 1;
      group.vel.push(new V3((d.x / l) * rand(2, 7), rand(1, 6), (d.z / l) * rand(2, 7)));
      group.av.push(new V3(rand(-3, 3), rand(-3, 3), rand(-3, 3)));
    }
    debris.push(group);
    scene.remove(this.root);
    const i = enemies.indexOf(this);
    if (i >= 0) enemies.splice(i, 1);
    shootDirty = true;
    const top = c.y + this.h;
    for (let y = c.y + 0.4; y < top + 0.05; y += Math.max(0.55, this.h / 6)) {
      const p = c.clone();
      p.y = y;
      for (const col of [0x3ff0ff, 0xff3fb4, 0xffd23a, 0xffffff, 0xa66bff])
        bossShards.emit(p, 20, col, 9, 5, 1.8, UPV, 0.4, 1, 1.0);
      for (const col of SHARD_COLS) confetti.emit(p, 16, col, 8, 8, 2.0, UPV, 0.8, 1, 0.85);
      spawnBoom(p, 6, 0.45, y > c.y + this.h * 0.5 ? 0xff3fb4 : 0x3ff0ff);
    }
    flashLight(c.clone().add(new V3(0, this.h * 0.45, 0)), 2200, 0.5, 0xff6fd0);
    player.shake = Math.max(player.shake, 0.55);
    SFX.bossShatter();
    G.kills++;
    addScore(25000, 'COLOSSUS SHATTERED +25000');
  }
  // ---- reinforcement waves (health thresholds + a modest drip below 25%) ----
  minionCount() {
    return enemies.filter((e) => e !== this && !e.dead).length;
  }
  checkWaves() {
    if (this.state !== 'fight' || this.hp <= 0) return;
    const frac = this.hp / this.maxHp;
    for (let i = 0; i < BOSS_WAVES.length; i++)
      if (!this.waveFired[i] && frac <= BOSS_WAVES[i].at) {
        this.waveFired[i] = true;
        this.releaseWave(i);
      }
    if (frac <= 0.25 && !this.dripT) this.dripT = 8;
  }
  releaseWave(i) {
    const W = BOSS_WAVES[i],
      mul = typeof diffMul === 'function' ? diffMul('bossWave') : 1,
      need = Math.max(W.n, Math.round(W.n * mul)),
      types = W.types || [];
    const made = this.spawnMinions(need, types);
    this.stats.waves++;
    this.waveLog.push({ i, at: W.at, want: need, made, hp: this.hp });
    if (made > 0) {
      bossWarn('REINFORCEMENTS');
      SFX.reinforce();
    }
    return made;
  }
  dripMinions(dt) {
    if (this.state !== 'fight' || this.hp <= 0 || this.hp / this.maxHp > 0.25) return;
    this.dripT -= dt;
    if (this.dripT > 0) return;
    this.dripT = rand(16, 22);
    if (this.minionCount() >= BOSS_MINION_CAP) return;
    const n = 1;
    const types = [];
    for (let k = 0; k < n; k++)
      types.push(Math.random() < 0.3 ? 'fast' : Math.random() < 0.2 ? 'big' : null);
    const made = this.spawnMinions(n, types);
    if (made > 0) {
      this.waveLog.push({ i: 'drip', made, hp: this.hp });
      bossWarn('REINFORCEMENTS');
      SFX.reinforce();
    }
  }
  pickMinionSpot() {
    const fx = -Math.sin(player.yaw),
      fz = -Math.cos(player.yaw),
      px = player.pos.x,
      py = player.pos.y,
      pz = player.pos.z;
    const cand = [];
    for (const p of SPAWNS) {
      if (p[1] > 1.0) continue; // ground-floor spawns: the boss lives downstairs
      const dx = p[0] - px,
        dz = p[2] - pz,
        d = Math.hypot(dx, dz) + Math.abs(p[1] - py);
      if (d < 22) continue; // never on top of (or next to) the player
      if (Math.hypot(p[0] - this.pos.x, p[2] - this.pos.z) < 6) continue;
      if (
        enemies.some(
          (e) =>
            !e.dead &&
            Math.hypot(e.pos.x - p[0], e.pos.z - p[2]) < 1.6 &&
            Math.abs(e.pos.y - p[1]) < 2,
        )
      )
        continue;
      if (blocked(p[0], p[2], p[1], p[1] + 1.8, 0.4)) continue;
      const along = (dx * fx + dz * fz) / (d || 1); // >0 = in front of the camera
      cand.push({ p, d, along });
    }
    const behind = cand.filter((c) => c.along < 0.12);
    const pool = behind.length ? behind : cand.filter((c) => c.d > 18);
    if (!pool.length) return null;
    pool.sort((a, b) => b.d - a.d);
    return pool[Math.floor(Math.random() * Math.min(6, pool.length))].p;
  }
  spawnMinions(n, types) {
    let made = 0;
    const room = BOSS_MINION_CAP - this.minionCount();
    n = Math.min(n, Math.max(0, room));
    for (let t = 0; t < 40 && made < n; t++) {
      const p = this.pickMinionSpot();
      if (!p) break;
      const typ = types && types[made] != null ? types[made] : null;
      const w0 = G.wave;
      G.wave = Math.max(G.wave, 4);
      const e = spawnEnemy(false, p, typ);
      G.wave = w0;
      if (!e) continue;
      e.minion = true;
      e.wake();
      e.wakeTimer = 0;
      const sp = new V3(p[0], p[1] + 1, p[2]);
      popFx(sp, 1.3);
      sparks.emit(sp, 24, BOSS_PH[this.ph].col, 6, 2.2, 0.55);
      made++;
    }
    return made;
  }
  // ---- attacks ----
  choose() {
    const pf = nearFloor(player.pos.y),
      d = d2D(player.pos, this.pos),
      P = BOSS_PH[this.ph],
      mins = enemies.filter((e) => !e.boss && !e.dead).length;
    let k;
    if (this.ph >= 2 && this.summonT <= 0 && mins < (this.ph === 3 ? 6 : 5)) k = 'summon';
    else if (pf === 0 && d < 44 && !(this.lastKinds[0] === 'slam' && this.lastKinds[1] === 'slam'))
      k = 'slam';
    else k = 'blade';
    this.lastKinds.unshift(k);
    this.lastKinds.length = 3;
    const tele = Math.max(1.1, k === 'summon' ? 1.2 : P.tele + (k === 'blade' ? 0.3 : 0));
    this.act = {
      k,
      t: 0,
      tele,
      dur: tele + (k === 'slam' ? (this.ph === 3 ? 1.9 : 1.3) : k === 'blade' ? 1.1 : 1.0),
      fired: 0,
    };
    if (k === 'slam') {
      this.stats.slams++;
      bossWarn('SHOCKWAVE INCOMING  ·  JUMP IT');
      SFX.bossCharge(1);
      this.act.warn = addWarnRing(this.pos.x, this.pos.z);
    } else if (k === 'blade') {
      this.stats.blades++;
      this.act.zone = bladeZone();
      this.act.warn = addWarnRect(this.act.zone);
      bossWarn('SWEEP INCOMING  ·  GET OUT OF THE RED ZONE');
      SFX.bossCharge(2);
    } else {
      this.stats.summons++;
      this.summonT = this.ph === 3 ? 16 : 18;
      bossWarn('IT IS CALLING THE DISPLAYS');
      SFX.bossCharge(3);
    }
  }
  runAct(dt) {
    const a = this.act;
    a.t += dt;
    const P = BOSS_PH[this.ph];
    if (a.k === 'slam') {
      if (a.warn) a.warn.m.material.opacity = 0.25 + 0.35 * Math.abs(Math.sin(a.t * 9));
      const hitAt = [a.tele + 0.12, ...(this.ph === 3 ? [a.tele + 0.82] : [])];
      while (a.fired < hitAt.length && a.t >= hitAt[a.fired]) {
        a.fired++;
        this.slamImpact(P.slam * (typeof diffMul === 'function' ? diffMul('bossDmg') : 1));
      }
    } else if (a.k === 'blade') {
      if (a.warn) a.warn.m.material.opacity = 0.22 + 0.33 * Math.abs(Math.sin(a.t * 10));
      if (!a.fired && a.t >= a.tele) {
        a.fired = 1;
        this.throwBlade(a.zone, P.blade * (typeof diffMul === 'function' ? diffMul('bossDmg') : 1));
        if (a.warn) a.warn.life = 0.45;
      }
    } else if (a.k === 'summon') {
      if (!a.fired && a.t >= a.tele) {
        a.fired = 1;
        this.summon(Math.round((this.ph === 3 ? 3 : 4) * (typeof diffMul === 'function' ? diffMul('bossWave') : 1)));
      }
    }
    if (a.t >= a.dur) {
      if (a.warn) a.warn.life = Math.min(a.warn.life, 0.2);
      this.act = null;
      this.cd = P.cad * rand(0.85, 1.1) * (typeof diffMul === 'function' ? diffMul('bossCad') : 1);
    }
  }
  slamImpact(dmg) {
    const p = new V3(this.pos.x, this.pos.y + 0.05, this.pos.z),
      f = new V3(Math.sin(this.facing), 0, Math.cos(this.facing));
    p.addScaledVector(f, 1.15);
    bossFx.rings.push(makeRing(p, dmg));
    dust.emit(p.clone().add(new V3(0, 0.5, 0)), 40, 0x6a6480, 10, -0.3, 1.8, null, 1.5, 0.3, 3);
    sparks.emit(p, 60, BOSS_PH[this.ph].col, 14, 4, 0.7);
    spawnBoom(p.clone().add(new V3(0, 0.7, 0)), 7, 0.32, BOSS_PH[this.ph].col);
    const dp = player.pos.distanceTo(p);
    player.shake = Math.max(player.shake, clamp(0.75 - dp / 50, 0.1, 0.75));
    SFX.bossSlam(dp, p);
    if (typeof pulseHaptic === 'function') pulseHaptic('slam');
  }
  throwBlade(z, dmg) {
    this.root.updateMatrixWorld(true);
    const from = this.P.rHand.getWorldPosition(new V3()),
      to = new V3((z.x0 + z.x1) / 2, z.y + 1.1, (z.z0 + z.z1) / 2);
    const m = new THREE.Mesh(BHG.box, addMat(BOSS_PH[this.ph].col, 0.95));
    m.scale.set(0.35, 0.35, 3);
    scene.add(m);
    m.position.copy(from);
    m.lookAt(to);
    bossFx.blades.push({ m, from, to, z, t: 0, fly: 0.32, dmg, hit: false });
    SFX.bossBlade(player.pos.distanceTo(to));
  }
  summon(n) {
    const zl = SPAWNS.filter(
      (p) =>
        p[0] > 48 &&
        p[0] < 140 &&
        (p[1] < 1 || p[1] < 8) &&
        !(Math.abs(p[0] - this.pos.x) < 8 && Math.abs(p[2] - this.pos.z) < 8),
    );
    let made = 0;
    n = Math.min(n, Math.max(0, BOSS_MINION_CAP - this.minionCount()));
    for (let t = 0; t < 40 && made < n; t++) {
      const p = pick(zl);
      if (!p || Math.hypot(p[0] - player.pos.x, p[2] - player.pos.z) < 10) continue;
      if (
        enemies.some(
          (e) => Math.hypot(e.pos.x - p[0], e.pos.z - p[2]) < 1.4 && Math.abs(e.pos.y - p[1]) < 2,
        )
      )
        continue;
      const w0 = G.wave;
      G.wave = 4;
      const e = spawnEnemy(false, p, this.ph === 3 && made % 2 ? 'fast' : null);
      G.wave = w0;
      if (e) {
        e.state = 'hunt';
        e.wakeTimer = 0;
        e.minion = true;
        made++;
        sparks.emit(new V3(p[0], p[1] + 1, p[2]), 20, BOSS_PH[this.ph].col, 5, 2, 0.5);
      }
    }
    this.lastSummon = made;
    return made;
  }
  update(dt) {
    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash <= 0) this.setEmissive(0);
    }
    const pulse = 0.55 + 0.45 * Math.sin(G.time * 7);
    for (const w of Object.values(this.wp)) {
      if (w.broken) continue;
      if (w.flash > 0) w.flash -= dt;
      const c = BOSS_PH[this.ph].col,
        k = w.exposed ? (w.flash > 0 ? 3 : 0.9 + 0.9 * pulse) : 0;
      w.mat.emissive.setHex(c).multiplyScalar(k);
    }
    if (this.flare > 0) {
      this.flare = Math.max(0, this.flare - dt * 0.8);
    }
    this.neon.color
      .setHex(BOSS_PH[this.ph].col)
      .multiplyScalar(2.2 + this.flare * 3 + (this.state === 'dying' ? Math.random() * 3 : 0));
    if (typeof cxGlow === 'function') cxGlow(this);
    if (this.state === 'march') {
      if (this.scale !== BOSS_TRAILER_S) {
        this.scale = BOSS_TRAILER_S;
        this.r = MANNEQUIN.BOSS_RADIUS * BOSS_TRAILER_S;
        this.h = MANNEQUIN.HEIGHT * BOSS_TRAILER_S;
      }
      unstickBoss(this);
    } else if (this.state === 'fight') this.nudgeOut(dt);
    if (this.state === 'intro') {
      this.animate(dt);
      this.sync();
      return;
    }
    if (this.state === 'march') {
      const to = this.marchTo || [BOSS.X - 28, BOSS.Z],
        dx = to[0] - this.pos.x,
        dz = to[1] - this.pos.z,
        d = Math.hypot(dx, dz) || 1,
        spd = this.marchSpd || 7.2;
      if (d > 0.5) {
        resolveBossMove(this, this.pos.x + (dx / d) * spd * dt, this.pos.z + (dz / d) * spd * dt);
        this.facing = turnTo(this.facing, Math.atan2(dx, dz), dt * 3);
      }
      const prev = this.gait || 0;
      this.gait = prev + (spd * dt) / Math.max(1.5, 0.7 * this.scale);
      this.phase = this.gait;
      this.flare = 0.55;
      if (Math.floor(this.gait) > Math.floor(prev)) {
        SFX.bossStomp(this.pos.distanceTo(player.pos));
        player.shake = Math.max(player.shake, 0.7);
      }
      this.animate(dt);
      this.sync();
      return;
    }
    if (this.state === 'dying') {
      this.dieT += dt;
      if (Math.random() < dt * 9) {
        const ws = Object.values(this.wp);
        const w = pick(ws);
        const p = this.wpWorld(w);
        bossShards.emit(p, 14, pick([0x3ff0ff, 0xff3fb4, 0xffffff]), 7, 6, 1.2, UPV, 0.6, 1, 0.4);
      }
      this.animate(dt);
      this.sync();
      if (this.dieT >= 2.4) this.shatter();
      return;
    }
    this.summonT -= dt;
    this.dripMinions(dt);
    this.checkWaves();
    const dx = player.pos.x - this.pos.x,
      dz = player.pos.z - this.pos.z,
      want = Math.atan2(dx, dz),
      f0 = this.facing;
    // telegraphed attacks: plant its feet and square up to the player (as before); otherwise it lumbers along its own nav path (locomote)
    if (this.act && this.act.t < this.act.tele * 0.6)
      this.facing = turnTo(this.facing, want, dt * (this.ph === 3 ? 1.3 : 0.9));
    this.locomote(dt, !!this.act);
    this.turnV = (this.facing - f0) / Math.max(dt, 1e-4);
    if (!this.act) {
      this.cd -= dt;
      if (this.cd <= 0) this.choose();
    } else this.runAct(dt);
    this.phase += dt * Math.min(2, Math.abs(this.turnV || 0) * 2);
    this.animate(dt);
    this.sync();
  }
  // ---- locomotion: a slow, heavy, relentless walk along the boss nav graph (never over overpasses, never through solids) ----
  nudgeOut(dt) {
    if (!bossBlockedAt(this.pos.x, this.pos.z, BOSS_R - 0.05)) return;
    const c = navCell(this.pos.x, this.pos.z),
      q = bossNearest(0, c[0], c[1], 14);
    if (!q) return;
    const tx = NX0 + (q[0] + 0.5) * NAVS,
      tz = NZ0 + (q[1] + 0.5) * NAVS,
      d = Math.hypot(tx - this.pos.x, tz - this.pos.z) || 1,
      s = Math.min(d, 4 * dt);
    this.pos.x += ((tx - this.pos.x) / d) * s;
    this.pos.z += ((tz - this.pos.z) / d) * s;
  }
  replan() {
    const nv = this.nav,
      P = player.pos,
      pf = nearFloor(P.y),
      dist = d2D(P, this.pos),
      offFloor = Math.abs(P.y - this.pos.y) > 2.5 || pf !== 0;
    let gx = P.x,
      gz = P.z;
    if (this.forceRoam) {
      nv.modeT = 0;
      nv.roam = null;
      this.forceRoam = false;
    }
    if (nv.mode === 'roam' && nv.modeT > 0 && nv.roam) {
      gx = nv.roam.x;
      gz = nv.roam.z;
    } else {
      nv.mode = 'chase';
      if (pf === 0 && !offFloor && dist < 11.5) {
        const ang = Math.atan2(this.pos.x - P.x, this.pos.z - P.z) + nv.orbit * 0.7;
        gx = P.x + Math.sin(ang) * 11;
        gz = P.z + Math.cos(ang) * 11;
      }
    }
    let plan = bossNavPath(0, this.pos.x, this.pos.z, gx, gz);
    if (plan && !plan.reached && nv.mode === 'chase' && pf === 0 && dist < 11.5) {
      nv.orbit = -nv.orbit;
    }
    // unreachable (other floor / sealed pocket) or already as close as a ground-bound giant can get: roam so it never just stands under a balcony
    const close =
      (plan && !plan.reached && d2D(plan[plan.length - 1], this.pos) < 5) ||
      (offFloor && dist < 16);
    if (close) {
      let best = null;
      for (let k = 0; k < 8; k++) {
        const a2 = this.facing + rand(-1.1, 1.1),
          L2 = rand(18, 50),
          rx = this.pos.x + Math.sin(a2) * L2,
          rz = this.pos.z + Math.cos(a2) * L2,
          p2 = bossNavPath(0, this.pos.x, this.pos.z, rx, rz);
        if (p2 && p2.length > 6 && (!best || p2.length > best.p.length))
          best = { p: p2, x: rx, z: rz };
      }
      if (best) {
        plan = best.p;
        nv.mode = 'roam';
        nv.modeT = 9;
        nv.roam = { x: best.x, z: best.z };
      }
    }
    nv.path = plan;
    nv.pi = 0;
  }
  locomote(dt, acting) {
    const nv = this.nav;
    nv.t -= dt;
    nv.modeT -= dt;
    if ((this.stuckT || 0) > 0.9) {
      this.forceRoam = true;
      this.stuckT = 0;
      nv.t = 0;
      nv.modeT = 0;
    }
    if (
      nv.t <= 0 ||
      !nv.path ||
      (nv.path.length &&
        nv.pi >= nv.path.length - 1 &&
        Math.hypot(
          nv.path[nv.path.length - 1].x - this.pos.x,
          nv.path[nv.path.length - 1].z - this.pos.z,
        ) < 1.6)
    ) {
      nv.t = 0.55 + Math.random() * 0.15;
      this.replan();
    }
    const path = nv.path;
    let tx = this.pos.x,
      tz = this.pos.z,
      endD = 0;
    if (path && path.length) {
      while (
        nv.pi < path.length - 1 &&
        Math.hypot(path[nv.pi].x - this.pos.x, path[nv.pi].z - this.pos.z) < 2.2
      )
        nv.pi++;
      for (let k = Math.min(path.length - 1, nv.pi + 5); k > nv.pi; k--) {
        const n = path[k];
        if (
          Math.hypot(n.x - this.pos.x, n.z - this.pos.z) < 14 &&
          bossLineFree(this.pos.x, this.pos.z, n.x, n.z, BOSS_R + 0.12)
        ) {
          nv.pi = k;
          break;
        }
      }
      tx = path[nv.pi].x;
      tz = path[nv.pi].z;
      endD = Math.hypot(path[path.length - 1].x - this.pos.x, path[path.length - 1].z - this.pos.z);
    }
    const hd = Math.hypot(tx - this.pos.x, tz - this.pos.z);
    let vt = 0;
    if (!acting && !this.hold && hd > 0.4) {
      const want = Math.atan2(tx - this.pos.x, tz - this.pos.z),
        df =
          ((((want - this.facing + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) -
          Math.PI;
      this.facing = turnTo(this.facing, want, BOSS_TURN * dt); // capped turn rate: it swings round like a heavy statue
      const align = clamp(1.5 - Math.abs(df) / 0.7, 0.18, 1),
        arrive = clamp((endD - 1) / 7, 0.3, 1);
      vt = (BOSS_WALK + 0.25 * (this.ph - 1)) * align * arrive; // keeps creeping round in a wide arc even when facing away: never just stands there
    }
    this.v += clamp(vt - this.v, -BOSS_DEC * dt, BOSS_ACC * dt); // gradual accel / decel
    this.walkAmt = clamp(this.v / BOSS_WALK, 0, 1.2);
    if (this.v <= 0.05 && !acting && !this.hold) this.stuckT = (this.stuckT || 0) + dt;
    if (this.v > 0.02) {
      const sx = Math.sin(this.facing),
        sz = Math.cos(this.facing),
        st = this.v * dt,
        p = this.pos,
        pl = player.pos,
        flat = Math.abs(pl.y - p.y) < 3,
        keep = BOSS_R + player.r + 1.2;
      const ok = (x, z) =>
        !bossBlockedAt(x, z, BOSS_R) &&
        !(
          flat &&
          Math.hypot(x - pl.x, z - pl.z) < keep &&
          Math.hypot(x - pl.x, z - pl.z) < Math.hypot(p.x - pl.x, p.z - pl.z)
        );
      const nx = p.x + sx * st,
        nz = p.z + sz * st;
      let moved = 0;
      if (ok(nx, nz)) {
        p.x = nx;
        p.z = nz;
        moved = st;
      } else if (ok(nx, p.z)) {
        p.x = nx;
        moved = Math.abs(sx * st);
      } else if (ok(p.x, nz)) {
        p.z = nz;
        moved = Math.abs(sz * st);
      } else {
        this.v *= 0.5;
        nv.t = Math.min(nv.t, 0.1);
      }
      if (moved < 0.008) this.stuckT = (this.stuckT || 0) + dt;
      else this.stuckT = 0;
      this.gait += moved / BOSS_STRIDE;
      this.walkDist = (this.walkDist || 0) + moved;
      const fs = Math.floor(this.gait + 0.5);
      if (fs > (this.lastFs == null ? fs : this.lastFs)) this.footfall(fs);
      this.lastFs = this.lastFs == null ? fs : Math.max(this.lastFs, fs);
    }
  }
  footfall(n) {
    this.stats.steps++;
    const d = d2D(player.pos, this.pos);
    SFX.bossStomp(d);
    if (state === 'playing' && !G.cine)
      player.shake = Math.max(player.shake, 0.38 * clamp(1 - d / 45, 0, 1)); // thud + a rumble that fades with distance (scaled to the 4.8 m body)
    const side = n % 2 ? 1 : -1,
      rx = Math.cos(this.facing) * side * 0.1 * this.scale,
      rz = -Math.sin(this.facing) * side * 0.1 * this.scale,
      f = Math.sin(this.facing) * 1.4,
      g = Math.cos(this.facing) * 1.4;
    dust.emit(
      new V3(this.pos.x + rx + f, 0.2, this.pos.z + rz + g),
      10,
      0x6a6480,
      5,
      -0.2,
      1.1,
      null,
      1.2,
      0.3,
      2,
    );
  }
  animate(dt) {
    const P = this.P;
    this.resetJoints();
    const a = this.act,
      br = Math.sin(G.time * 1.3) * 0.03;
    P.torso.rotation.x = 0.04 + br;
    P.lSh.rotation.z = -0.2;
    P.rSh.rotation.z = 0.2;
    P.lEl.rotation.x = -0.25;
    P.rEl.rotation.x = -0.25;
    P.head.rotation.y = this.headYaw;
    P.head.rotation.x = -0.08;
    if (this.state === 'march') {
      const sw = Math.sin((this.gait || 0) * Math.PI),
        plant = 1 - Math.abs(Math.cos((this.gait || 0) * Math.PI));
      P.lHip.rotation.x = -sw * 0.72;
      P.rHip.rotation.x = sw * 0.72;
      P.lKn.rotation.x = Math.max(0, sw) * 0.9;
      P.rKn.rotation.x = Math.max(0, -sw) * 0.9;
      P.lSh.rotation.set(sw * 0.5, 0, -0.16);
      P.rSh.rotation.set(-sw * 0.5, 0, 0.16);
      P.lEl.rotation.x = -0.28 - Math.max(0, -sw) * 0.25;
      P.rEl.rotation.x = -0.28 - Math.max(0, sw) * 0.25;
      P.torso.rotation.x = 0.1;
      P.torso.rotation.y = sw * 0.1;
      P.hips.position.y = 0.98 - plant * 0.08;
      P.head.rotation.y = 0;
      P.head.rotation.x = -0.08;
      return;
    }
    P.hips.position.x = 0;
    const wk = this.state === 'fight' ? this.walkAmt || 0 : 0;
    if (wk > 0.02) {
      // heavy lumbering walk: deliberate stride, weight shift + side-to-side sway, dip at every footfall, stiff mannequin arms
      const g = this.gait,
        s1 = Math.sin(g * Math.PI),
        c1 = Math.cos(g * Math.PI),
        dip = Math.abs(s1);
      P.lHip.rotation.x = -s1 * 0.62 * wk;
      P.rHip.rotation.x = s1 * 0.62 * wk;
      P.lKn.rotation.x = Math.max(0, s1) * 0.85 * wk;
      P.rKn.rotation.x = Math.max(0, -s1) * 0.85 * wk;
      P.lSh.rotation.x = s1 * 0.4 * wk;
      P.rSh.rotation.x = -s1 * 0.4 * wk;
      P.lEl.rotation.x = -0.14;
      P.rEl.rotation.x = -0.14; // arms swing stiff from the shoulder, elbows barely bend
      P.hips.position.x = c1 * 0.05 * wk;
      P.hips.position.y = 0.98 - dip * 0.075 * wk; // weight shifts over the planted leg, body sinks at each step
      P.torso.rotation.z = -c1 * 0.075 * wk;
      P.torso.rotation.y = s1 * 0.09 * wk;
      P.torso.rotation.x = 0.07 + Math.sin(g * Math.PI * 2) * 0.025 * wk;
      P.head.rotation.z = c1 * 0.05 * wk;
      P.head.rotation.x = -0.08;
    } else {
      const sw = Math.sin(this.phase * Math.PI) * 0.18;
      P.lHip.rotation.x = -sw;
      P.rHip.rotation.x = sw;
    } // shuffle while turning
    if (this.state === 'dying') {
      const k = Math.min(1, this.dieT / 2.4);
      P.torso.rotation.x = 0.1 + k * 0.5 + Math.sin(this.dieT * 40) * 0.04;
      P.lSh.rotation.z = -0.2 - k;
      P.rSh.rotation.z = 0.2 + k;
      P.head.rotation.z = k * 0.6;
      P.lKn.rotation.x = k * 0.8;
      P.rKn.rotation.x = k * 0.8;
      P.lHip.rotation.x = -k * 0.6;
      P.rHip.rotation.x = -k * 0.6;
      P.hips.position.y = 0.98 - k * 0.2;
      return;
    }
    if (!a) return;
    const sm = (x) => x * x * (3 - 2 * x),
      k = sm(clamp(a.t / a.tele, 0, 1)),
      r = clamp((a.t - a.tele) / 0.16, 0, 1),
      back = clamp((a.t - a.tele - 0.35) / Math.max(0.3, a.dur - a.tele - 0.35), 0, 1);
    if (a.k === 'slam') {
      const down = r * (1 - back);
      P.lSh.rotation.x = P.rSh.rotation.x = -2.45 * k * (1 - r) - 1.2 * down;
      P.lEl.rotation.x = P.rEl.rotation.x = -0.25 - 0.5 * k * (1 - r);
      P.torso.rotation.x = -0.18 * k * (1 - r) + 0.62 * down + br;
      P.hips.position.y = 0.98 - 0.14 * down;
      P.lHip.rotation.x = P.rHip.rotation.x = -0.6 * down;
      P.lKn.rotation.x = P.rKn.rotation.x = 1.0 * down;
      P.head.rotation.x = -0.3 * k * (1 - r);
    } else if (a.k === 'blade') {
      const s = r * (1 - back);
      P.rSh.rotation.z = 0.2 + 1.5 * k * (1 - r);
      P.rSh.rotation.x = -1.4 * s - 0.4 * k;
      P.torso.rotation.y = 0.65 * k * (1 - r) - 0.75 * s;
      P.rEl.rotation.x = -0.25 - 0.6 * k * (1 - r);
      P.lSh.rotation.x = -0.4 * k;
    } else if (a.k === 'summon') {
      const s = k * (1 - back);
      P.lSh.rotation.z = -0.2 - 2.3 * s;
      P.rSh.rotation.z = 0.2 + 2.3 * s;
      P.head.rotation.x = -0.45 * s;
      P.torso.rotation.x = -0.12 * s;
    } else if (a.k === 'stagger') {
      const s = Math.sin(a.t * 8) * (1 - a.t / a.dur);
      P.torso.rotation.x = 0.35 * Math.abs(s) + 0.1;
      P.torso.rotation.z = s * 0.2;
      P.head.rotation.z = -s * 0.4;
      P.lSh.rotation.z = -0.6;
      P.rSh.rotation.z = 0.6;
    }
  }
}
// ---- telegraph + attack fx ----
function addWarnRing(x, z) {
  const m = new THREE.Mesh(BHG.ringF, addMat(0xff2a4a, 0.4));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, ((boss && boss.pos.y) || 0) + 0.06, z);
  m.scale.setScalar(5);
  scene.add(m);
  const w = { m, life: 99 };
  bossFx.warns.push(w);
  return w;
}
function bladeZone() {
  const pf = nearFloor(player.pos.y),
    y = FLOORS[pf],
    px = clamp(player.pos.x, -96, 148),
    pz = player.pos.z;
  if (pf > 0 && Math.abs(pz) >= 21) {
    const s = Math.sign(pz);
    return { x0: px - 6, x1: px + 6, z0: s > 0 ? 21.4 : -30.6, z1: s > 0 ? 30.6 : -21.4, y, pf };
  }
  return { x0: px - 6, x1: px + 6, z0: pz - 4, z1: pz + 4, y, pf };
}
function addWarnRect(z) {
  const m = new THREE.Mesh(BHG.plane, addMat(0xff2a4a, 0.35));
  m.rotation.x = -Math.PI / 2;
  m.scale.set(z.x1 - z.x0, z.z1 - z.z0, 1);
  m.position.set((z.x0 + z.x1) / 2, z.y + 0.05, (z.z0 + z.z1) / 2);
  scene.add(m);
  const w = { m, life: 99 };
  bossFx.warns.push(w);
  return w;
}
function makeRing(p, dmg) {
  const g = new THREE.Group();
  g.position.copy(p);
  const wall = new THREE.Mesh(BHG.ringW, addMat(0xff3fb4, 0.8));
  wall.position.y = 0.38;
  const fl = new THREE.Mesh(BHG.ringF, addMat(0x3ff0ff, 0.9));
  fl.rotation.x = -Math.PI / 2;
  fl.position.y = 0.03;
  g.add(wall, fl);
  scene.add(g);
  return { g, wall, fl, r: 3, v: 15, max: 46, dmg, hit: false, c: p.clone() };
}
function clearBossFx() {
  for (const r of bossFx.rings) scene.remove(r.g);
  for (const b of bossFx.blades) scene.remove(b.m);
  for (const w of bossFx.warns) scene.remove(w.m);
  bossFx.rings.length = bossFx.blades.length = bossFx.warns.length = 0;
}
function updateBossFx(dt) {
  for (let i = bossFx.rings.length - 1; i >= 0; i--) {
    const R = bossFx.rings[i];
    R.r += R.v * dt;
    const k = R.r / R.max;
    R.g.scale.set(R.r, 1, R.r);
    R.wall.material.opacity = 0.8 * (1 - k);
    R.fl.material.opacity = 0.9 * (1 - k);
    if (!R.hit && state === 'playing' && !G.cine && !G.ending) {
      const d = Math.hypot(player.pos.x - R.c.x, player.pos.z - R.c.z),
        airborne =
          !player.onGround ||
          player.pos.y - groundAt(player.pos.x, player.pos.z, player.pos.y + 0.3, 0.3) > 0.3;
      if (player.pos.y < 1.2 && Math.abs(d - R.r) < 1.0 && !airborne) {
        R.hit = true;
        const nx = (player.pos.x - R.c.x) / (d || 1),
          nz = (player.pos.z - R.c.z) / (d || 1);
        damagePlayer(R.dmg, nx * 0.6, nz * 0.6);
        player.vel.y = 3;
        player.onGround = false;
        G.bossHits = (G.bossHits || 0) + 1;
        G.bossHitBy = 'slam';
      }
    }
    if (R.r >= R.max) {
      scene.remove(R.g);
      bossFx.rings.splice(i, 1);
    }
  }
  for (let i = bossFx.blades.length - 1; i >= 0; i--) {
    const B = bossFx.blades[i];
    B.t += dt;
    const z = B.z;
    if (B.t < B.fly) {
      const u = B.t / B.fly;
      B.m.position.lerpVectors(B.from, B.to, u);
      B.m.lookAt(B.to);
    } else {
      const u = clamp((B.t - B.fly) / 0.35, 0, 1);
      B.m.position.copy(B.to);
      B.m.rotation.set(0, 0, 0);
      B.m.scale.set(0.3 + (z.x1 - z.x0) * u, 0.35, 0.35 + (z.z1 - z.z0) * 0.12);
      B.m.material.opacity = 0.95 * (1 - Math.max(0, u - 0.6) / 0.4);
      if (!B.hit) {
        B.hit = true;
        sparks.emit(B.to, 50, 0xff3fb4, 10, 5, 0.6);
        flashLight(B.to.clone(), 700, 0.2, 0xff3fb4);
        const p = player.pos,
          m = 0.3,
          inZone =
            p.x > z.x0 - m &&
            p.x < z.x1 + m &&
            p.z > z.z0 - m &&
            p.z < z.z1 + m &&
            Math.abs(p.y - z.y) < 2.2;
        if (inZone && state === 'playing' && !G.cine && !G.ending) {
          const dzs = Math.sign(p.z - boss.pos.z) || 1;
          damagePlayer(B.dmg, 0, dzs * 0.8);
          G.bossHits = (G.bossHits || 0) + 1;
          G.bossHitBy = 'blade';
        }
      }
      if (u >= 1) {
        scene.remove(B.m);
        bossFx.blades.splice(i, 1);
      }
    }
  }
  for (let i = bossFx.warns.length - 1; i >= 0; i--) {
    const W = bossFx.warns[i];
    W.life -= dt;
    if (W.life <= 0) {
      scene.remove(W.m);
      bossFx.warns.splice(i, 1);
    }
  }
  if (bossWarnT > 0) {
    bossWarnT -= dt;
    if (bossWarnT <= 0) {
      const w = BOSS_HUD.warn();
      if (w) w.style.opacity = '0';
    }
  }
}
// ---- encounter flow ----
function startBoss() {
  for (const e of enemies.slice()) {
    scene.remove(e.root);
  }
  enemies.length = 0;
  clearBossFx();
  G.boss = true;
  G.bossPending = 0;
  G.bossDefeated = false;
  G.bossHits = 0;
  G.level = 5;
  G.toSpawn = 0;
  G.pickT = 8;
  G.healT = 12;
  G.ending = null;
  boss = new Boss(BOSS.X, BOSS.Z);
  enemies.push(boss);
  shootDirty = true;
  let sx = 64,
    sz = 0;
  for (let k = 0; k < 20 && blocked(sx, sz, 0, 1.8, 0.45); k++) sz += k % 2 ? -k * 0.5 : k * 0.5;
  player.pos.set(sx, 0, sz);
  player.vel.set(0, 0, 0);
  // No refill here: the player enters the Colossus fight with the health and ammo carried over from level 5.
  // snapshotLevel(true) below records those carried-in values, so a boss retry restores them too.
  player.onGround = true;
  playTrack(6, 1.0);
  A.intensity = 1;
  hud.banner.style.opacity = '0';
  bannerT = 0;
  G.cine = { t: 0, dur: BOSS.CINE };
  drawWeapon = false;
  $('hud').classList.add('cine');
  const card = BOSS_HUD.card();
  if (card) card.classList.remove('show');
  const h = BOSS_HUD.el();
  if (h) h.classList.remove('show');
  snapshotLevel(true);
  paBoss();
  colossusStart();
}
function bossCine(dt) {
  const C = G.cine;
  C.t += dt;
  const t = C.t,
    b = boss,
    ease = (x) => x * x * (3 - 2 * x);
  const u = ease(clamp(t / 4.2, 0, 1)),
    y = 0.45 + u * (BOSS_H - 0.35),
    fwdX = Math.sin(b.facing),
    fwdZ = Math.cos(b.facing);
  // pan up the body from its feet to its head, from in front and slightly to the side (distances scaled to the 4.8 m figure)
  let cx = b.pos.x + fwdX * (5.2 + u * 2.2) - fwdZ * (2.8 - u * 0.9),
    cz = b.pos.z + fwdZ * (5.2 + u * 2.2) + fwdX * (2.8 - u * 0.9),
    cy = y,
    lx = b.pos.x,
    ly = Math.max(1.15, y * 0.96 + 0.35),
    lz = b.pos.z;
  b.headYaw = t < 4.0 ? 1.25 : 1.25 * (1 - ease(clamp((t - 4.0) / 1.2, 0, 1))); // the head turns to look at you
  if (t > 4.6 && !C.roared) {
    C.roared = true;
    b.flare = 1;
    SFX.bossRoar(0);
    player.shake = 0.4;
  }
  if (t > 4.4 && !C.card) {
    C.card = true;
    const c = BOSS_HUD.card();
    if (c) c.classList.add('show');
  }
  if (t > 5.4) {
    const h = BOSS_HUD.el();
    if (h) h.classList.add('show');
  }
  if (t > 5.6) {
    const v = ease(clamp((t - 5.6) / (C.dur - 5.6), 0, 1));
    const ex = player.pos.x,
      ey = player.pos.y + EYE,
      ez = player.pos.z;
    cx += (ex - cx) * v;
    cy += (ey - cy) * v;
    cz += (ez - cz) * v;
    ly += (b.pos.y + BOSS_H * 0.62 - ly) * v;
  }
  camera.position.set(cx, cy, cz);
  camera.lookAt(lx, ly, lz);
  if (camera.fov !== 56) {
    camera.fov = 56;
    camera.updateProjectionMatrix();
  }
  if (t >= C.dur) {
    G.cine = null;
    b.state = 'fight';
    b.headYaw = 0;
    const dx = b.pos.x - player.pos.x,
      dz = b.pos.z - player.pos.z;
    player.yaw = Math.atan2(-dx, -dz);
    player.pitch = Math.atan2(b.pos.y + BOSS_H * 0.62 - (player.pos.y + EYE), Math.hypot(dx, dz));
    $('hud').classList.remove('cine');
    const c = BOSS_HUD.card();
    if (c) c.classList.remove('show');
    banner('FINAL BOSS', 'SHOOT THE GLOWING KNEES  ·  JUMP THE SHOCKWAVES');
  }
}
function updateBossFight(dt) {
  updateBossFx(dt);
  if (!boss) return;
  const f = BOSS_HUD.fill();
  if (f) f.style.width = ((100 * boss.hp) / boss.maxHp).toFixed(1) + '%';
  const ph = BOSS_HUD.ph();
  if (ph)
    ph.textContent = boss.state === 'dying' || boss.dead ? 'DEFEATED' : 'PHASE ' + boss.ph + ' / 3';
  if (boss.state === 'fight') {
    G.pickT -= dt;
    G.healT -= dt;
    if (G.pickT <= 0) {
      G.pickT = 20;
      const s = pick(BOSS_PICKS);
      spawnPickup('ammo', s[0] + rand(-1, 1), s[1], s[2], 30);
    }
    if (G.healT <= 0) {
      G.healT = 20;
      const s = pick(BOSS_PICKS);
      spawnPickup('health', s[0] + rand(-1, 1), s[1], s[2], 30);
    }
  }
  if (boss.dead && !G.ending) {
    G.ending = { t: 0 };
    const h = BOSS_HUD.el();
    if (h) h.classList.remove('show');
  }
}
// Ending cinematic. Starts the moment the Colossus is beaten: the camera frames it as it cracks apart (dying, 2.4 s),
// it shatters into neon shards (no gore), two more shard bursts ring out, then the victory banners. Skippable like the intro.
// Where the Colossus actually stands (it walks around the Food Court during the fight), not its spawn point.
function endingFocus() {
  const b = typeof boss !== 'undefined' ? boss : null;
  if (b && b.pos) return { x: b.pos.x, y: b.pos.y, z: b.pos.z, h: b.h || 5 };
  return { x: BOSS.X, y: 0, z: BOSS.Z, h: 5 };
}
// true when nothing of the level lies between the camera point and the Colossus torso
function endingClearLOS(cx, cy, cz, f) {
  const tx = f.x,
    ty = f.y + f.h * 0.55,
    tz = f.z;
  const dx = tx - cx,
    dy = ty - cy,
    dz = tz - cz,
    L = Math.hypot(dx, dy, dz);
  if (L < 0.5) return false;
  // the camera point itself must be in open space
  if (blocked(cx, cz, cy - 0.4, cy + 0.4, 0.45)) return false;
  if (typeof raycaster === 'undefined') return true;
  raycaster.set(new V3(cx, cy, cz), new V3(dx / L, dy / L, dz / L));
  raycaster.far = Math.max(0.1, L - 1.2); // ignore hits on the Colossus itself
  return raycaster.intersectObjects(levelMeshes, false).length === 0;
}
// Pick a vantage 10-14 m from the Colossus, 2.5-3.5 m above its feet, with a clear view of its torso.
// Prefers the side the player was watching from, then sweeps around it.
function pickEndingView(f) {
  const base = Math.atan2(player.pos.x - f.x, player.pos.z - f.z);
  let best = null;
  for (const R of [12, 13.5, 10.5, 15, 9, 17]) {
    for (let k = 0; k < 24; k++) {
      const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12),
        a = base + off;
      for (const hgt of [3.0, 3.5, 2.5, 4.2]) {
        const cx = f.x + Math.sin(a) * R,
          cy = f.y + hgt,
          cz = f.z + Math.cos(a) * R;
        if (endingClearLOS(cx, cy, cz, f)) return { a, R, hgt };
        if (!best) best = { a, R, hgt };
      }
    }
  }
  return best;
}
function bossEnding(dt) {
  const E = G.ending;
  E.t += dt;
  const t = E.t,
    f = endingFocus(),
    bh = f.h;
  if (!E.view) {
    E.view = pickEndingView(f);
    E.focus = f;
  }
  const a = E.view.a + t * 0.06,
    R = Math.min(16, E.view.R + t * 0.25),
    shake = t > 2.3 && t < 3.4 ? (3.4 - t) * 0.35 : 0;
  let cx = f.x + Math.sin(a) * R,
    cy = f.y + E.view.hgt + t * 0.12,
    cz = f.z + Math.cos(a) * R;
  // if the slow orbit drifts behind something, hold the last clear vantage
  if (endingClearLOS(cx, cy, cz, f)) E.lastCam = [cx, cy, cz];
  else if (E.lastCam) [cx, cy, cz] = E.lastCam;
  camera.position.set(
    cx + (Math.random() - 0.5) * shake,
    cy + (Math.random() - 0.5) * shake,
    cz + (Math.random() - 0.5) * shake,
  );
  camera.lookAt(f.x, f.y + Math.max(1.6, bh * 0.55 - t * 0.08), f.z);
  drawWeapon = false;
  $('hud').classList.add('cine');
  endSkipShow(t >= END_SKIP_AT);
  const c = new V3(f.x, f.y, f.z);
  for (const [k, at, y, n] of [
    ['s1', 2.9, 0.55, 26],
    ['s2', 3.45, 0.3, 34],
  ])
    if (t > at && !E[k]) {
      E[k] = true;
      E.bursts = (E.bursts || 0) + 1;
      const p = c.clone();
      p.y = bh * y;
      for (const col of [0x3ff0ff, 0xff3fb4, 0xffd23a, 0xa66bff, 0xffffff])
        bossShards.emit(p, n, col, 12, 6, 2.2, UPV, 0.5, 1, 1.0);
      spawnBoom(p, 8, 0.5, k === 's1' ? 0x3ff0ff : 0xff3fb4);
      flashLight(p, 1600, 0.35, k === 's1' ? 0x6ff6ff : 0xff6fd0);
    }
  if (t > 4.0 && !E.b1) {
    E.b1 = true;
    banner('MALL SECURED', 'THE STARLIGHT GALLERIA IS QUIET AGAIN');
  }
  if (t > 7.0 && !E.b2) {
    E.b2 = true;
    banner('YOU SURVIVED THE NIGHT', 'MANNEQUIN MAYHEM  ·  NEON EDITION');
  }
  if (t > 10.5) endEnding();
}
const END_SKIP_AT = 2.0; // the ending can only be skipped after it has played for 2 s
const END_SKIP_KEYS = ['Enter', 'NumpadEnter', 'Escape'];
// Keys currently held down, tracked from every keydown/keyup so a key that was already held when the ending
// started (or was pressed before the 2 s mark and is still held) never counts as a fresh press.
const endKeyHeld = Object.create(null);
const endSkipSwallow = Object.create(null);
addEventListener(
  'keydown',
  (e) => {
    const wasHeld = !!endKeyHeld[e.code] || e.repeat;
    endKeyHeld[e.code] = true;
    if (endSkipSwallow[e.code]) {
      // the press that skipped the ending is still held: keep swallowing it (and its repeats) so it does not
      // reach the victory screen, where Enter means "play again"
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (!G.ending || state !== 'playing') return;
    if (e.code === 'Space') {
      // swallowed so Space never jumps during the ending; it no longer skips
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (END_SKIP_KEYS.includes(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!wasHeld && skipEnding()) endSkipSwallow[e.code] = true;
    }
  },
  true,
);
addEventListener(
  'keyup',
  (e) => {
    endKeyHeld[e.code] = false;
    endSkipSwallow[e.code] = false;
  },
  true,
);
function endSkipEl() {
  let el = document.getElementById('eSkip');
  if (!el) {
    el = document.createElement('div');
    el.id = 'eSkip';
    el.textContent = 'PRESS ENTER TO SKIP';
    el.style.cssText =
      'position:fixed;right:28px;bottom:24px;z-index:60;font:600 13px/1 monospace;letter-spacing:3px;color:#bfefff;text-shadow:0 0 8px #3ff0ff;opacity:0;transition:opacity .4s;pointer-events:none';
    document.body.appendChild(el);
  }
  return el;
}
function endSkipShow(on) {
  const el = endSkipEl();
  el.style.opacity = on ? '0.85' : '0';
}
function endEnding() {
  endSkipShow(false);
  if (typeof boss !== 'undefined' && boss && !boss.dead) boss.shatter();
  victory();
}
function skipEnding() {
  const E = G.ending;
  if (!E || state !== 'playing' || E.t < END_SKIP_AT || E.skipped) return false;
  E.skipped = true;
  G.endingSkipped = true;
  endEnding();
  return true;
}
Object.assign(SFX, {
  bossSlam(d = 20, pos) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime,
      occ = typeof soundOccluded === 'function' && pos ? soundOccluded(pos) : false,
      v = clamp(1.2 - d / 70, 0.25, 1) * (occ ? 0.4 : 1);
    let dest = null;
    if (occ) {
      const lp = A.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540;
      lp.connect(A.sfx);
      dest = lp;
    }
    tone('sine', 120, 28, t, 0.9, 1.1 * v, dest);
    noise(t, 0.5, 0.9 * v, 'lowpass', 900, 120, dest, 0.7, 8);
    noise(t + 0.02, 1.2, 0.35 * v, 'bandpass', 300, 90, A.revIn, 0.6);
    tone('square', 70, 30, t, 0.35, 0.35 * v, dest, 0.002, 400);
  },
  bossCrack(d = 20) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime,
      v = clamp(1.2 - d / 80, 0.3, 1);
    noise(t, 0.05, 0.9 * v, 'highpass', 2500, 0, null, 0.7, 12);
    for (let k = 0; k < 7; k++)
      noise(
        t + k * 0.03 + Math.random() * 0.02,
        0.06,
        0.35 * v,
        'bandpass',
        rand(2500, 6500),
        0,
        null,
        3,
      );
    tone('triangle', 1800, 600, t, 0.25, 0.2 * v);
    noise(t, 0.6, 0.2 * v, 'highpass', 4000, 0, A.revIn, 0.5);
  },
  bossBlade(d = 20) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime,
      v = clamp(1.2 - d / 70, 0.3, 1);
    noise(t, 0.4, 0.6 * v, 'bandpass', 600, 4500, null, 2.5, 4);
    tone('sawtooth', 220, 880, t, 0.3, 0.12 * v, null, 0.01, 3000);
  },
  bossCharge(k = 1) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    tone('sawtooth', 55, k === 2 ? 220 : 110, t, 1.1, 0.16, null, 0.3, 900);
    noise(t, 1.1, 0.12, 'bandpass', 300, 2400, null, 4);
  },
  reinforce() {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    tone('sawtooth', 180, 520, t, 0.22, 0.14, null, 0.02, 1800);
    tone('square', 90, 240, t, 0.32, 0.1, null, 0.01, 700);
    noise(t, 0.28, 0.22, 'bandpass', 900, 2400, null, 2.2);
    noise(t, 0.45, 0.1, 'highpass', 2000, 0, A.revIn, 0.5);
  },
  bossRoar(k = 0) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    for (const f of [41, 43.6, 61.7])
      tone('sawtooth', f, f * (k === 4 ? 0.5 : 0.85), t, 1.6, 0.18, null, 0.08, 700);
    noise(t, 1.5, 0.35, 'bandpass', 220, 120, null, 1.5, 6);
    noise(t, 2.0, 0.18, 'lowpass', 600, 0, A.revIn);
  },
  bossStomp(d = 12) {
    if (!A.ctx) return;
    const t = A.ctx.currentTime,
      v = clamp(1.35 - d / 50, 0.55, 1);
    tone('sine', 90, 42, t, 0.55, 1.05 * v);
    tone('sine', 180, 85, t, 0.38, 0.7 * v);
    tone('sine', 270, 130, t, 0.22, 0.32 * v);
    tone('triangle', 55, 32, t, 0.28, 0.4 * v, null, 0.002, 280);
    noise(t, 0.22, 0.85 * v, 'lowpass', 520, 90, null, 0.6, 8);
    noise(t, 0.14, 0.45 * v, 'bandpass', 220, 70, null, 1.0);
    noise(t, 0.5, 0.22 * v, 'lowpass', 400, 80, A.revIn, 0.5);
  },
  bossShatter() {
    if (!A.ctx) return;
    const t = A.ctx.currentTime;
    noise(t, 0.08, 1.0, 'highpass', 1200, 0, null, 0.6, 14);
    tone('sine', 90, 25, t, 1.3, 1.0);
    noise(t, 1.8, 0.5, 'lowpass', 1600, 200, null, 0.6, 6);
    for (let k = 0; k < 26; k++)
      noise(
        t + 0.05 + k * 0.045 * Math.random() * 2,
        0.07,
        0.3,
        'bandpass',
        rand(2000, 7000),
        0,
        null,
        3,
      );
    noise(t, 3, 0.3, 'highpass', 3000, 0, A.revIn, 0.5);
  },
});
