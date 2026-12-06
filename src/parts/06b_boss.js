// ================= FINAL BOSS: THE COLOSSUS =================
// A 14 m display mannequin (jointed fiberglass, featureless head, glowing neon seams) that wakes in the food court atrium after level 5.
// 3 phases; each phase exposes glowing weak points (knees -> shoulders/elbows -> head/chest core) that take full damage, crack and shard off.
// Attacks are always telegraphed (wind-up pose + floor warning + HUD call-out, >= 1.1 s): ground-slam shockwave rings (jump them),
// neon sweep blades thrown at the player's balcony / position (move out of the red zone), and mannequin summons (phases 2-3).
// Solid: it is a (big) cylinder in `enemies`, so collidePlayerMannequins() keeps the player out of it. No gore: it shatters into neon shards.
const BOSS = { X: 114, Z: 0, S: 7.6, HP: 6500, NAME: 'THE COLOSSUS', SUB: 'FLAGSHIP DISPLAY MODEL  ·  FOOD COURT ATRIUM', CINE: 7.2 };
const BOSS_PH = [null,
  { at: 1.0, exp: ['lKn', 'rKn'], cad: 5.0, col: 0x3ff0ff, slam: 16, blade: 20, tele: 1.45 },
  { at: 0.66, exp: ['lSh', 'rSh', 'lEl', 'rEl'], cad: 4.3, col: 0xff3fb4, slam: 18, blade: 22, tele: 1.35 },
  { at: 0.33, exp: ['head', 'core'], cad: 3.8, col: 0xff2a4a, slam: 18, blade: 22, tele: 1.2 }];
const BOSS_PICKS = [[52, 0, 15], [52, 0, -15], [78, 0, 17], [78, 0, -17], [60, 5.6, 26], [60, 5.6, -26], [104, 5.6, 26], [104, 5.6, -26], [84, 11.2, 26], [84, 11.2, -26]];
let boss = null; const bossFx = { rings: [], blades: [], warns: [] };
const bossShards = new PS(900, 0.42, THREE.AdditiveBlending, TEX.confetti, 1);
const BHG = { box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 12, 8), core: new THREE.OctahedronGeometry(0.06, 0), ringW: new THREE.CylinderGeometry(1, 1, 0.8, 72, 1, true), ringF: new THREE.RingGeometry(0.93, 1, 72), plane: new THREE.PlaneGeometry(1, 1) };
const neonMat = (hex, k = 2.2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), toneMapped: false });
const addMat = (hex, op) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const BOSS_HUD = { el: () => $('bossHud'), fill: () => $('bossFill'), ph: () => $('bossPhase'), card: () => $('bossCard'), warn: () => $('bossWarn') };
let bossWarnT = 0;
function bossWarn(t) { const w = BOSS_HUD.warn(); if (!w) return; w.textContent = t; w.style.opacity = '1'; bossWarnT = 1.6; }
class Boss extends Mannequin {
  constructor(x, z) {
    super(x, 0, z, { scale: BOSS.S, hp: BOSS.HP, walk: 0, run: 0, dmg: 0, type: 'boss', wake: 1e9, wakeDist: 0, facing: -Math.PI / 2 });
    this.boss = true; this.r = 0.3 * BOSS.S; this.h = 1.85 * BOSS.S; this.state = 'intro'; this.ph = 1; this.act = null; this.cd = 2.2; this.summonT = 6; this.headYaw = 1.25; this.flare = 0;
    this.lastKinds = []; this.dieT = 0; this.stats = { slams: 0, blades: 0, summons: 0, broken: 0 };
    for (const k of BOSS_PH[1].exp) this.wp[k].exposed = true; this.pose(0); this.sync();
  }
  build() {
    const skin = new THREE.MeshStandardMaterial({ color: 0xf1f2f6, roughness: 0.12, metalness: 0, envMap: MANNE_ENV, envMapIntensity: 1.3 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe6eaf2, roughness: 0.15, metalness: 1, envMap: MANNE_ENV, envMapIntensity: 1.7 });
    const neon = this.neon = neonMat(BOSS_PH[1].col), neon2 = this.neon2 = neonMat(0xff3fb4, 1.8);
    this.mats = [skin, chrome, neon, neon2]; this.skinMat = skin;
    const parts = this.parts = []; const P = this.P = {}; this.wp = {}; this.hits = [];
    const add = (parent, geo, mat, x, y, z, part, sx, sy, sz, cast) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (sx) m.scale.set(sx, sy, sz); m.castShadow = !!cast; m.receiveShadow = true; m.userData.part = part || 'body'; parent.add(m); parts.push(m); return m; };
    const ring = (parent, x, y, z, r, mat = neon, rx = Math.PI / 2) => { const m = add(parent, MG.seam, mat, x, y, z, 'body', r, r, r * 1.4); m.rotation.x = rx; return m; };
    const hv = (parent, geo, x, y, z, sx, sy, sz, part, wp) => { const m = new THREE.Mesh(geo, hitMat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.visible = false; m.userData.enemy = this; m.userData.part = part; if (wp) m.userData.wp = wp; parent.add(m); this.hits.push(m); return m; };
    const WP = (name, parent, x, y, z, s, hitR, hp) => { const mat = new THREE.MeshStandardMaterial({ color: 0xe6eaf2, roughness: 0.15, metalness: 1, envMap: MANNE_ENV, envMapIntensity: 1.7, emissive: 0x000000 }); this.mats.push(mat);
      if (name === 'head') { mat.color.setHex(0xf1f2f6); mat.metalness = 0; mat.roughness = 0.12; mat.envMapIntensity = 1.3; } const m = name === 'core' ? add(parent, BHG.core, mat, x, y, z, 'body', s, s * 1.4, s * 0.6) : name === 'head' ? add(parent, MG.head, mat, x, y, z, 'body', 0.82, 1.16, 0.92, true) : add(parent, MG.joint, mat, x, y, z, 'body', s, s, s); const h = hv(parent, BHG.ball, x, y, z, hitR, hitR, hitR, name === 'head' ? 'head' : 'wp', name);
      this.wp[name] = { name, mesh: m, mat, hit: h, hp, hp0: hp, broken: false, exposed: false, flash: 0 }; return m; };
    const root = this.root = new THREE.Group(); root.rotation.order = 'YXZ';
    const hips = P.hips = new THREE.Group(); hips.position.y = 0.98; root.add(hips);
    add(hips, MG.pelvis, skin, 0, 0, 0, 'body', 0.95, 1, 0.8, true).rotation.z = Math.PI / 2; ring(hips, 0, 0.02, 0, 0.115);
    hv(hips, BHG.box, 0, 0, 0, 0.36, 0.2, 0.24, 'body');
    const torso = P.torso = new THREE.Group(); torso.position.y = 0.06; hips.add(torso);
    add(torso, MG.chest, skin, 0, 0.28, 0, 'body', 1.25, 1, 0.75, true); ring(torso, 0, 0.02, 0, 0.13); ring(torso, 0, 0.53, 0, 0.055);
    add(torso, BHG.box, neon, 0, 0.27, 0.118, 'body', 0.008, 0.36, 0.006); add(torso, BHG.box, neon, 0, 0.27, -0.118, 'body', 0.008, 0.36, 0.006); // front/back mould seams
    for (const sd of [-1, 1]) add(torso, BHG.box, neon, sd * 0.2, 0.3, 0, 'body', 0.006, 0.3, 0.13);
    WP('core', torso, 0, 0.33, 0.125, 1, 0.09, 700);
    hv(torso, BHG.box, 0, 0.28, 0, 0.34, 0.6, 0.24, 'body');
    add(torso, MG.neck, skin, 0, 0.58, 0);
    const head = P.head = new THREE.Group(); head.position.y = 0.63; torso.add(head);
    WP('head', head, 0, 0.13, 0, 1, 0.15, 900); ring(head, 0, 0.115, 0, 0.1, neon2); add(head, BHG.box, neon2, 0, 0.14, 0.104, 'body', 0.007, 0.17, 0.008); add(head, MG.joint, chrome, 0, -0.01, 0, 'body', 0.75, 0.75, 0.75); // featureless egg head (a weak point in phase 3), one glowing visor-line seam
    for (const sd of [-1, 1]) {
      const k = sd < 0 ? 'l' : 'r';
      const sh = new THREE.Group(); sh.position.set(sd * 0.25, 0.46, 0); torso.add(sh);
      WP(k + 'Sh', sh, 0, 0, 0, 1.15, 0.11, 520); this.wp[k + 'Sh'].hit.position.set(sd * 0.02, 0, 0.03); add(sh, MG.upper, skin, 0, -0.16, 0, 'body', 0, 0, 0, true); ring(sh, 0, -0.07, 0, 0.05); hv(sh, BHG.box, 0, -0.16, 0, 0.11, 0.3, 0.11, 'body');
      const el = new THREE.Group(); el.position.y = -0.32; sh.add(el);
      WP(k + 'El', el, 0, 0, 0, 0.95, 0.085, 420); add(el, MG.fore, skin, 0, -0.14, 0, 'body', 0, 0, 0, true); ring(el, 0, -0.26, 0, 0.038); add(el, MG.hand, skin, 0, -0.36, 0.005, 'body', 1, 1, 0.55); hv(el, BHG.box, 0, -0.18, 0, 0.1, 0.36, 0.1, 'body');
      const hand = new THREE.Object3D(); hand.position.y = -0.38; el.add(hand); P[k + 'Hand'] = hand;
      const hp = new THREE.Group(); hp.position.set(sd * 0.1, -0.06, 0); hips.add(hp);
      add(hp, MG.joint, chrome, 0, -0.03, 0, 'body', 1.25, 1.25, 1.25); add(hp, MG.thigh, skin, 0, -0.23, 0, 'body', 0, 0, 0, true); ring(hp, 0, -0.1, 0, 0.072); hv(hp, BHG.box, 0, -0.23, 0, 0.15, 0.42, 0.15, 'body');
      const kn = new THREE.Group(); kn.position.y = -0.45; hp.add(kn);
      WP(k + 'Kn', kn, 0, 0, 0, 1.2, 0.1, 600); add(kn, MG.shin, skin, 0, -0.22, 0, 'body', 0, 0, 0, true); ring(kn, 0, -0.38, 0, 0.05); add(kn, MG.foot, skin, 0, -0.47, 0.05).rotation.x = Math.PI / 2; hv(kn, BHG.box, 0, -0.24, 0, 0.12, 0.46, 0.14, 'body');
      P[k + 'Sh'] = sh; P[k + 'El'] = el; P[k + 'Hip'] = hp; P[k + 'Kn'] = kn;
    }
    // display base: a lit plinth ring under its feet (store display, not a monster)
    const plinth = new THREE.Mesh(MG.base, chrome); plinth.position.set(0, 0.0, 0); plinth.scale.set(2.2, 1, 2.2); root.add(plinth); parts.push(plinth); plinth.receiveShadow = true;
    const pr = new THREE.Mesh(BHG.ringF, neon2); pr.rotation.x = -Math.PI / 2; pr.position.y = 0.04; pr.scale.setScalar(0.5); root.add(pr); parts.push(pr);
    this.hBody = this.hits[1]; this.hLegs = this.hits[0]; this.hHead = this.wp.head.hit;
  }
  setEmissive(v) { this.skinMat.emissive.setRGB(v, v * 0.55, v * 0.95); }
  sync() { this.root.position.copy(this.pos); this.root.rotation.y = this.facing; this.root.rotation.x = 0; this.root.scale.setScalar(this.scale); }
  wake() { } knock() { }
  hit(dm, head, dir, imp = 1, obj) {
    if (this.dead || this.state !== 'fight') return;
    const w = obj && obj.userData.wp ? this.wp[obj.userData.wp] : null; let mult;
    if (w && w.exposed && !w.broken) { mult = w.name === 'head' ? 0.6 : 1; w.hp -= dm * mult; w.flash = 0.09; this.weakHits = (this.weakHits || 0) + 1; if (w.hp <= 0) this.breakWP(w, true); }
    else if (!obj && imp > 1) mult = 0.45;     // plasma mortar splash
    else mult = head ? 0.1 : 0.25;              // armoured fiberglass
    this.flash = 0.05; this.setEmissive(0.25); this.damage(dm * mult);
  }
  damage(v) {
    if (this.state !== 'fight') return; this.hp = Math.max(0, this.hp - v); this.dealt = (this.dealt || 0) + v;
    while (this.ph < 3 && this.hp <= this.maxHp * BOSS_PH[this.ph + 1].at) this.setPhase(this.ph + 1);
    if (this.hp <= 0) this.defeat();
  }
  wpWorld(w) { this.root.updateMatrixWorld(true); return w.mesh.getWorldPosition(new V3()); }
  breakWP(w, byPlayer) {
    if (w.broken) return; w.broken = true; w.exposed = false; this.stats.broken++;
    const p = this.wpWorld(w); for (const c of [BOSS_PH[this.ph].col, 0xffffff, 0xff3fb4, 0x3ff0ff]) bossShards.emit(p, 26, c, 9, 7, 1.6, UPV, 0.6, 1, 0.5);
    for (const col of SHARD_COLS) confetti.emit(p, 10, col, 8, 9, 2.0, UPV, 1.0, 1, 0.6); spawnBoom(p, 6, 0.3, BOSS_PH[this.ph].col); flashLight(p.clone(), 900, 0.25, BOSS_PH[this.ph].col);
    w.mesh.scale.multiplyScalar(w.name === 'head' ? 0.8 : 0.55); w.mat.color.setHex(0x26222c); w.mat.metalness = 0.2; w.mat.roughness = 0.9; w.mat.emissive.setHex(0x3a0818);
    SFX.bossCrack(p.distanceTo(player.pos)); player.shake = Math.max(player.shake, 0.25);
    if (byPlayer) { addScore(500, 'WEAK POINT SHATTERED +500'); this.damage(this.maxHp * 0.03); }
  }
  setPhase(n) {
    const prev = BOSS_PH[this.ph]; for (const k of prev.exp) if (!this.wp[k].broken) this.breakWP(this.wp[k], false);
    this.ph = n; const P = BOSS_PH[n]; for (const k of P.exp) this.wp[k].exposed = true;
    this.neon.color.setHex(P.col).multiplyScalar(2.4); this.act = { k: 'stagger', t: 0, tele: 99, dur: 1.8 }; this.cd = 1.2; this.summonT = n === 2 ? 0.5 : 4; for (const fy of [0, 5.6, 11.2]) { const c = BOSS_PICKS.filter(q => q[1] === fy); const q = c[Math.floor(Math.random() * c.length)]; spawnPickup('health', q[0], q[1], q[2], 30); }
    banner('PHASE ' + n, n === 2 ? 'ITS SHOULDERS AND ELBOWS ARE GLOWING  ·  AIM HIGH' : 'ENRAGED  ·  SHOOT THE HEAD AND THE CHEST CORE'); SFX.bossRoar(n); bossWarn(n === 2 ? 'WEAK POINTS MOVED: SHOULDERS + ELBOWS' : 'FINAL PHASE: HEAD + CHEST CORE');
  }
  defeat() {
    if (this.state === 'dying') return; this.state = 'dying'; this.dieT = 0; this.act = null; this.hp = 0;
    for (const w of Object.values(this.wp)) w.exposed = false; for (const e of enemies.slice()) if (e !== this && !e.dead) e.die(new V3(e.pos.x - this.pos.x, 0, e.pos.z - this.pos.z).normalize(), false, 1);
    clearBossFx(); banner('THE COLOSSUS FALLS', 'DISPLAY MODEL DECOMMISSIONED'); SFX.bossRoar(4); G.bossDefeated = true;
  }
  shatter() {
    this.dead = true; this.root.updateMatrixWorld(true); const c = this.pos.clone();
    const group = { meshes: [], vel: [], av: [], floor: this.pos.y, life: 6, mats: this.mats };
    for (const m of this.parts) { scene.attach(m); group.meshes.push(m); const wp = m.getWorldPosition(new V3()), d = wp.clone().sub(c); d.y = 0; const l = d.length() || 1;
      group.vel.push(new V3(d.x / l * rand(2, 7), rand(1, 6), d.z / l * rand(2, 7))); group.av.push(new V3(rand(-3, 3), rand(-3, 3), rand(-3, 3))); }
    debris.push(group); scene.remove(this.root); const i = enemies.indexOf(this); if (i >= 0) enemies.splice(i, 1); shootDirty = true;
    for (let y = 1; y < 14; y += 2.2) { const p = c.clone(); p.y = y; for (const col of [0x3ff0ff, 0xff3fb4, 0xffd23a, 0xffffff, 0xa66bff]) bossShards.emit(p, 22, col, 12, 6, 2.2, UPV, 0.4, 1, 1.2); for (const col of SHARD_COLS) confetti.emit(p, 14, col, 10, 9, 2.4, UPV, 0.8, 1, 1.0); spawnBoom(p, 9, 0.5, y > 7 ? 0xff3fb4 : 0x3ff0ff); }
    flashLight(c.clone().add(new V3(0, 6, 0)), 3000, 0.6, 0xff6fd0); player.shake = Math.max(player.shake, 0.8); SFX.bossShatter();
    G.kills++; addScore(25000, 'COLOSSUS SHATTERED +25000');
  }
  // ---- attacks ----
  choose() {
    const pf = nearFloor(player.pos.y), d = d2D(player.pos, this.pos), P = BOSS_PH[this.ph], mins = enemies.filter(e => !e.boss && !e.dead).length;
    let k; if (this.ph >= 2 && this.summonT <= 0 && mins < (this.ph === 3 ? 6 : 5)) k = 'summon';
    else if (pf === 0 && d < 44 && !(this.lastKinds[0] === 'slam' && this.lastKinds[1] === 'slam')) k = 'slam'; else k = 'blade';
    this.lastKinds.unshift(k); this.lastKinds.length = 3;
    const tele = k === 'summon' ? 1.2 : P.tele + (k === 'blade' ? 0.3 : 0);
    this.act = { k, t: 0, tele, dur: tele + (k === 'slam' ? (this.ph === 3 ? 1.9 : 1.3) : k === 'blade' ? 1.1 : 1.0), fired: 0 };
    if (k === 'slam') { this.stats.slams++; bossWarn('SHOCKWAVE INCOMING  ·  JUMP IT'); SFX.bossCharge(1); this.act.warn = addWarnRing(this.pos.x, this.pos.z); }
    else if (k === 'blade') { this.stats.blades++; this.act.zone = bladeZone(); this.act.warn = addWarnRect(this.act.zone); bossWarn('SWEEP INCOMING  ·  GET OUT OF THE RED ZONE'); SFX.bossCharge(2); }
    else { this.stats.summons++; this.summonT = this.ph === 3 ? 16 : 18; bossWarn('IT IS CALLING THE DISPLAYS'); SFX.bossCharge(3); }
  }
  runAct(dt) {
    const a = this.act; a.t += dt; const P = BOSS_PH[this.ph];
    if (a.k === 'slam') { if (a.warn) a.warn.m.material.opacity = 0.25 + 0.35 * Math.abs(Math.sin(a.t * 9));
      const hitAt = [a.tele + 0.12, ...(this.ph === 3 ? [a.tele + 0.82] : [])]; while (a.fired < hitAt.length && a.t >= hitAt[a.fired]) { a.fired++; this.slamImpact(P.slam); } }
    else if (a.k === 'blade') { if (a.warn) a.warn.m.material.opacity = 0.22 + 0.33 * Math.abs(Math.sin(a.t * 10)); if (!a.fired && a.t >= a.tele) { a.fired = 1; this.throwBlade(a.zone, P.blade); if (a.warn) a.warn.life = 0.45; } }
    else if (a.k === 'summon') { if (!a.fired && a.t >= a.tele) { a.fired = 1; this.summon(this.ph === 3 ? 3 : 4); } }
    if (a.t >= a.dur) { if (a.warn) a.warn.life = Math.min(a.warn.life, 0.2); this.act = null; this.cd = P.cad * rand(0.85, 1.1); }
  }
  slamImpact(dmg) {
    const p = new V3(this.pos.x, 0.05, this.pos.z), f = new V3(Math.sin(this.facing), 0, Math.cos(this.facing)); p.addScaledVector(f, 3.2);
    bossFx.rings.push(makeRing(p, dmg)); dust.emit(p.clone().add(new V3(0, 0.5, 0)), 40, 0x6a6480, 10, -0.3, 1.8, null, 1.5, 0.3, 3); sparks.emit(p, 60, BOSS_PH[this.ph].col, 14, 4, 0.7);
    spawnBoom(p.clone().add(new V3(0, 1, 0)), 10, 0.35, BOSS_PH[this.ph].col); const dp = player.pos.distanceTo(p); player.shake = Math.max(player.shake, clamp(1.2 - dp / 50, 0.15, 1)); SFX.bossSlam(dp);
  }
  throwBlade(z, dmg) {
    this.root.updateMatrixWorld(true); const from = this.P.rHand.getWorldPosition(new V3()), to = new V3((z.x0 + z.x1) / 2, z.y + 1.1, (z.z0 + z.z1) / 2);
    const m = new THREE.Mesh(BHG.box, addMat(BOSS_PH[this.ph].col, 0.95)); m.scale.set(0.35, 0.35, 3); scene.add(m); m.position.copy(from); m.lookAt(to);
    bossFx.blades.push({ m, from, to, z, t: 0, fly: 0.32, dmg, hit: false }); SFX.bossBlade(player.pos.distanceTo(to));
  }
  summon(n) {
    const zl = SPAWNS.filter(p => p[0] > 48 && p[0] < 140 && (p[1] < 1 || p[1] < 8) && !(Math.abs(p[0] - this.pos.x) < 8 && Math.abs(p[2] - this.pos.z) < 8));
    let made = 0; for (let t = 0; t < 40 && made < n; t++) { const p = pick(zl); if (!p || Math.hypot(p[0] - player.pos.x, p[2] - player.pos.z) < 10) continue; if (enemies.some(e => Math.hypot(e.pos.x - p[0], e.pos.z - p[2]) < 1.4 && Math.abs(e.pos.y - p[1]) < 2)) continue;
      const w0 = G.wave; G.wave = 4; const e = spawnEnemy(false, p, this.ph === 3 && made % 2 ? 'fast' : null); G.wave = w0; if (e) { e.state = 'hunt'; e.wakeTimer = 0; e.minion = true; made++; sparks.emit(new V3(p[0], p[1] + 1, p[2]), 20, BOSS_PH[this.ph].col, 5, 2, 0.5); } }
    this.lastSummon = made; return made;
  }
  update(dt) {
    if (this.flash > 0) { this.flash -= dt; if (this.flash <= 0) this.setEmissive(0); }
    const pulse = 0.55 + 0.45 * Math.sin(G.time * 7);
    for (const w of Object.values(this.wp)) { if (w.broken) continue; if (w.flash > 0) w.flash -= dt; const c = BOSS_PH[this.ph].col, k = w.exposed ? (w.flash > 0 ? 3 : 0.9 + 0.9 * pulse) : 0; w.mat.emissive.setHex(c).multiplyScalar(k); }
    if (this.flare > 0) { this.flare = Math.max(0, this.flare - dt * 0.8); }
    this.neon.color.setHex(BOSS_PH[this.ph].col).multiplyScalar(2.2 + this.flare * 3 + (this.state === 'dying' ? Math.random() * 3 : 0));
    if (this.state !== 'dying' && this.state !== 'intro') unstickBoss(this);
    if (this.state === 'intro') { this.animate(dt); this.sync(); return; }
    if (this.state === 'march') {
      const to = this.marchTo || [BOSS.X - 28, BOSS.Z], dx = to[0] - this.pos.x, dz = to[1] - this.pos.z, d = Math.hypot(dx, dz) || 1, spd = this.marchSpd || 7.2;
      if (d > 0.5) { resolveBossMove(this, this.pos.x + dx / d * spd * dt, this.pos.z + dz / d * spd * dt); this.facing = turnTo(this.facing, Math.atan2(dx, dz), dt * 3); }
      const prev = this.gait || 0; this.gait = prev + (spd * dt) / 6.4; this.phase = this.gait; this.flare = 0.55;
      if (Math.floor(this.gait) > Math.floor(prev)) { SFX.bossStomp(this.pos.distanceTo(player.pos)); player.shake = Math.max(player.shake, 0.7); }
      this.animate(dt); this.sync(); return;
    }
    if (this.state === 'dying') { this.dieT += dt; if (Math.random() < dt * 9) { const ws = Object.values(this.wp); const w = pick(ws); const p = this.wpWorld(w); bossShards.emit(p, 14, pick([0x3ff0ff, 0xff3fb4, 0xffffff]), 7, 6, 1.2, UPV, 0.6, 1, 0.4); }
      this.animate(dt); this.sync(); if (this.dieT >= 2.4) this.shatter(); return; }
    this.summonT -= dt;
    const dx = player.pos.x - this.pos.x, dz = player.pos.z - this.pos.z, want = Math.atan2(dx, dz), f0 = this.facing;
    if (!this.act || this.act.t < this.act.tele * 0.6) this.facing = turnTo(this.facing, want, dt * (this.ph === 3 ? 1.3 : 0.9)); this.turnV = (this.facing - f0) / Math.max(dt, 1e-4);
    if (!this.act) { this.cd -= dt; if (this.cd <= 0) this.choose(); } else this.runAct(dt);
    this.phase += dt * Math.min(2, Math.abs(this.turnV || 0) * 2); this.animate(dt); this.sync();
  }
  animate(dt) {
    const P = this.P; this.resetJoints(); const a = this.act, br = Math.sin(G.time * 1.3) * 0.03;
    P.torso.rotation.x = 0.04 + br; P.lSh.rotation.z = -0.2; P.rSh.rotation.z = 0.2; P.lEl.rotation.x = -0.25; P.rEl.rotation.x = -0.25; P.head.rotation.y = this.headYaw; P.head.rotation.x = -0.08;
    if (this.state === 'march') {
      const sw = Math.sin((this.gait || 0) * Math.PI), plant = 1 - Math.abs(Math.cos((this.gait || 0) * Math.PI));
      P.lHip.rotation.x = -sw * 0.72; P.rHip.rotation.x = sw * 0.72; P.lKn.rotation.x = Math.max(0, sw) * 0.9; P.rKn.rotation.x = Math.max(0, -sw) * 0.9;
      P.lSh.rotation.set(sw * 0.5, 0, -0.16); P.rSh.rotation.set(-sw * 0.5, 0, 0.16); P.lEl.rotation.x = -0.28 - Math.max(0, -sw) * 0.25; P.rEl.rotation.x = -0.28 - Math.max(0, sw) * 0.25;
      P.torso.rotation.x = 0.1; P.torso.rotation.y = sw * 0.1; P.hips.position.y = 0.98 - plant * 0.08; P.head.rotation.y = 0; P.head.rotation.x = -0.08; return;
    }
    const sw = Math.sin(this.phase * Math.PI) * 0.18; P.lHip.rotation.x = -sw; P.rHip.rotation.x = sw; // shuffle while turning
    if (this.state === 'dying') { const k = Math.min(1, this.dieT / 2.4); P.torso.rotation.x = 0.1 + k * 0.5 + Math.sin(this.dieT * 40) * 0.04; P.lSh.rotation.z = -0.2 - k; P.rSh.rotation.z = 0.2 + k; P.head.rotation.z = k * 0.6; P.lKn.rotation.x = k * 0.8; P.rKn.rotation.x = k * 0.8; P.lHip.rotation.x = -k * 0.6; P.rHip.rotation.x = -k * 0.6; P.hips.position.y = 0.98 - k * 0.2; return; }
    if (!a) return; const sm = x => x * x * (3 - 2 * x), k = sm(clamp(a.t / a.tele, 0, 1)), r = clamp((a.t - a.tele) / 0.16, 0, 1), back = clamp((a.t - a.tele - 0.35) / Math.max(0.3, a.dur - a.tele - 0.35), 0, 1);
    if (a.k === 'slam') { const down = r * (1 - back); P.lSh.rotation.x = P.rSh.rotation.x = -2.45 * k * (1 - r) - 1.2 * down; P.lEl.rotation.x = P.rEl.rotation.x = -0.25 - 0.5 * k * (1 - r); P.torso.rotation.x = -0.18 * k * (1 - r) + 0.62 * down + br; P.hips.position.y = 0.98 - 0.14 * down; P.lHip.rotation.x = P.rHip.rotation.x = -0.6 * down; P.lKn.rotation.x = P.rKn.rotation.x = 1.0 * down; P.head.rotation.x = -0.3 * k * (1 - r); }
    else if (a.k === 'blade') { const s = r * (1 - back); P.rSh.rotation.z = 0.2 + 1.5 * k * (1 - r); P.rSh.rotation.x = -1.4 * s - 0.4 * k; P.torso.rotation.y = 0.65 * k * (1 - r) - 0.75 * s; P.rEl.rotation.x = -0.25 - 0.6 * k * (1 - r); P.lSh.rotation.x = -0.4 * k; }
    else if (a.k === 'summon') { const s = k * (1 - back); P.lSh.rotation.z = -0.2 - 2.3 * s; P.rSh.rotation.z = 0.2 + 2.3 * s; P.head.rotation.x = -0.45 * s; P.torso.rotation.x = -0.12 * s; }
    else if (a.k === 'stagger') { const s = Math.sin(a.t * 8) * (1 - a.t / a.dur); P.torso.rotation.x = 0.35 * Math.abs(s) + 0.1; P.torso.rotation.z = s * 0.2; P.head.rotation.z = -s * 0.4; P.lSh.rotation.z = -0.6; P.rSh.rotation.z = 0.6; }
  }
}
// ---- telegraph + attack fx ----
function addWarnRing(x, z) { const m = new THREE.Mesh(BHG.ringF, addMat(0xff2a4a, 0.4)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z); m.scale.setScalar(9); scene.add(m); const w = { m, life: 99 }; bossFx.warns.push(w); return w; }
function bladeZone() {
  const pf = nearFloor(player.pos.y), y = FLOORS[pf], px = clamp(player.pos.x, -96, 148), pz = player.pos.z;
  if (pf > 0 && Math.abs(pz) >= 21) { const s = Math.sign(pz); return { x0: px - 6, x1: px + 6, z0: s > 0 ? 21.4 : -30.6, z1: s > 0 ? 30.6 : -21.4, y, pf }; }
  return { x0: px - 6, x1: px + 6, z0: pz - 4, z1: pz + 4, y, pf };
}
function addWarnRect(z) { const m = new THREE.Mesh(BHG.plane, addMat(0xff2a4a, 0.35)); m.rotation.x = -Math.PI / 2; m.scale.set(z.x1 - z.x0, z.z1 - z.z0, 1); m.position.set((z.x0 + z.x1) / 2, z.y + 0.05, (z.z0 + z.z1) / 2); scene.add(m); const w = { m, life: 99 }; bossFx.warns.push(w); return w; }
function makeRing(p, dmg) { const g = new THREE.Group(); g.position.copy(p); const wall = new THREE.Mesh(BHG.ringW, addMat(0xff3fb4, 0.8)); wall.position.y = 0.38; const fl = new THREE.Mesh(BHG.ringF, addMat(0x3ff0ff, 0.9)); fl.rotation.x = -Math.PI / 2; fl.position.y = 0.03; g.add(wall, fl); scene.add(g); return { g, wall, fl, r: 3, v: 15, max: 46, dmg, hit: false, c: p.clone() }; }
function clearBossFx() { for (const r of bossFx.rings) scene.remove(r.g); for (const b of bossFx.blades) scene.remove(b.m); for (const w of bossFx.warns) scene.remove(w.m); bossFx.rings.length = bossFx.blades.length = bossFx.warns.length = 0; }
function updateBossFx(dt) {
  for (let i = bossFx.rings.length - 1; i >= 0; i--) { const R = bossFx.rings[i]; R.r += R.v * dt; const k = R.r / R.max; R.g.scale.set(R.r, 1, R.r); R.wall.material.opacity = 0.8 * (1 - k); R.fl.material.opacity = 0.9 * (1 - k);
    if (!R.hit && state === 'playing' && !G.cine && !G.ending) { const d = Math.hypot(player.pos.x - R.c.x, player.pos.z - R.c.z), airborne = !player.onGround || player.pos.y - groundAt(player.pos.x, player.pos.z, player.pos.y + 0.3, 0.3) > 0.3;
      if (player.pos.y < 1.2 && Math.abs(d - R.r) < 1.0 && !airborne) { R.hit = true; const nx = (player.pos.x - R.c.x) / (d || 1), nz = (player.pos.z - R.c.z) / (d || 1); damagePlayer(R.dmg, nx * 0.6, nz * 0.6); player.vel.y = 3; player.onGround = false; G.bossHits = (G.bossHits || 0) + 1; G.bossHitBy = 'slam'; } }
    if (R.r >= R.max) { scene.remove(R.g); bossFx.rings.splice(i, 1); } }
  for (let i = bossFx.blades.length - 1; i >= 0; i--) { const B = bossFx.blades[i]; B.t += dt; const z = B.z;
    if (B.t < B.fly) { const u = B.t / B.fly; B.m.position.lerpVectors(B.from, B.to, u); B.m.lookAt(B.to); }
    else { const u = clamp((B.t - B.fly) / 0.35, 0, 1); B.m.position.copy(B.to); B.m.rotation.set(0, 0, 0); B.m.scale.set(0.3 + (z.x1 - z.x0) * u, 0.35, 0.35 + (z.z1 - z.z0) * 0.12); B.m.material.opacity = 0.95 * (1 - Math.max(0, u - 0.6) / 0.4);
      if (!B.hit) { B.hit = true; sparks.emit(B.to, 50, 0xff3fb4, 10, 5, 0.6); flashLight(B.to.clone(), 700, 0.2, 0xff3fb4);
        const p = player.pos, m = 0.3, inZone = p.x > z.x0 - m && p.x < z.x1 + m && p.z > z.z0 - m && p.z < z.z1 + m && Math.abs(p.y - z.y) < 2.2;
        if (inZone && state === 'playing' && !G.cine && !G.ending) { const dzs = Math.sign(p.z - boss.pos.z) || 1; damagePlayer(B.dmg, 0, dzs * 0.8); G.bossHits = (G.bossHits || 0) + 1; G.bossHitBy = 'blade'; } }
      if (u >= 1) { scene.remove(B.m); bossFx.blades.splice(i, 1); } } }
  for (let i = bossFx.warns.length - 1; i >= 0; i--) { const W = bossFx.warns[i]; W.life -= dt; if (W.life <= 0) { scene.remove(W.m); bossFx.warns.splice(i, 1); } }
  if (bossWarnT > 0) { bossWarnT -= dt; if (bossWarnT <= 0) { const w = BOSS_HUD.warn(); if (w) w.style.opacity = '0'; } }
}
// ---- encounter flow ----
function startBoss() {
  for (const e of enemies.slice()) { scene.remove(e.root); } enemies.length = 0; clearBossFx();
  G.boss = true; G.bossPending = 0; G.bossDefeated = false; G.bossHits = 0; G.level = 5; G.toSpawn = 0; G.pickT = 8; G.healT = 12; G.ending = null;
  boss = new Boss(BOSS.X, BOSS.Z); enemies.push(boss); shootDirty = true;
  let sx = 64, sz = 0; for (let k = 0; k < 20 && blocked(sx, sz, 0, 1.8, 0.45); k++) sz += k % 2 ? -k * 0.5 : k * 0.5; player.pos.set(sx, 0, sz); player.vel.set(0, 0, 0); player.health = 100; player.onGround = true;
  for (const w of WDEF) { w.st.res = w.resMax; w.st.mag = w.mag; }
  playTrack(6, 1.0); A.intensity = 1; hud.banner.style.opacity = '0'; bannerT = 0; G.cine = { t: 0, dur: BOSS.CINE }; drawWeapon = false; $('hud').classList.add('cine');
  const card = BOSS_HUD.card(); if (card) card.classList.remove('show'); const h = BOSS_HUD.el(); if (h) h.classList.remove('show');
}
function bossCine(dt) {
  const C = G.cine; C.t += dt; const t = C.t, b = boss, ease = x => x * x * (3 - 2 * x);
  const u = ease(clamp(t / 4.2, 0, 1)), y = 0.7 + u * 12.4, fwdX = Math.sin(b.facing), fwdZ = Math.cos(b.facing);
  // pan up the body from its feet to its head, from in front and slightly to the side
  let cx = b.pos.x + fwdX * (8.5 + u * 3.5) - fwdZ * (4.5 - u * 1.5), cz = b.pos.z + fwdZ * (8.5 + u * 3.5) + fwdX * (4.5 - u * 1.5), cy = y, lx = b.pos.x, ly = Math.max(1.5, y * 0.97 + 0.6), lz = b.pos.z;
  b.headYaw = t < 4.0 ? 1.25 : 1.25 * (1 - ease(clamp((t - 4.0) / 1.2, 0, 1)));   // the head turns to look at you
  if (t > 4.6 && !C.roared) { C.roared = true; b.flare = 1; SFX.bossRoar(0); player.shake = 0.4; }
  if (t > 4.4 && !C.card) { C.card = true; const c = BOSS_HUD.card(); if (c) c.classList.add('show'); }
  if (t > 5.4) { const h = BOSS_HUD.el(); if (h) h.classList.add('show'); }
  if (t > 5.6) { const v = ease(clamp((t - 5.6) / (C.dur - 5.6), 0, 1)); const ex = player.pos.x, ey = player.pos.y + EYE, ez = player.pos.z; cx += (ex - cx) * v; cy += (ey - cy) * v; cz += (ez - cz) * v; ly += (b.pos.y + 9 - ly) * v; }
  camera.position.set(cx, cy, cz); camera.lookAt(lx, ly, lz); if (camera.fov !== 56) { camera.fov = 56; camera.updateProjectionMatrix(); }
  if (t >= C.dur) { G.cine = null; b.state = 'fight'; b.headYaw = 0; const dx = b.pos.x - player.pos.x, dz = b.pos.z - player.pos.z; player.yaw = Math.atan2(-dx, -dz); player.pitch = Math.atan2(7.5 - EYE, Math.hypot(dx, dz)); $('hud').classList.remove('cine');
    const c = BOSS_HUD.card(); if (c) c.classList.remove('show'); banner('FINAL BOSS', 'SHOOT THE GLOWING KNEES  ·  JUMP THE SHOCKWAVES'); }
}
function updateBossFight(dt) {
  updateBossFx(dt); if (!boss) return;
  const f = BOSS_HUD.fill(); if (f) f.style.width = (100 * boss.hp / boss.maxHp).toFixed(1) + '%'; const ph = BOSS_HUD.ph(); if (ph) ph.textContent = boss.state === 'dying' || boss.dead ? 'DEFEATED' : 'PHASE ' + boss.ph + ' / 3';
  if (boss.state === 'fight') { G.pickT -= dt; G.healT -= dt;
    if (G.pickT <= 0) { G.pickT = 20; const s = pick(BOSS_PICKS); spawnPickup('ammo', s[0] + rand(-1, 1), s[1], s[2], 30); }
    if (G.healT <= 0) { G.healT = 20; const s = pick(BOSS_PICKS); spawnPickup('health', s[0] + rand(-1, 1), s[1], s[2], 30); } }
  if (boss.dead && !G.ending) { G.ending = { t: 0 }; const h = BOSS_HUD.el(); if (h) h.classList.remove('show'); }
}
function bossEnding(dt) {
  const E = G.ending; E.t += dt; const a = -2.2 + E.t * 0.16, R = 34;
  camera.position.set(BOSS.X + Math.sin(a) * R, 7 + E.t * 0.5, BOSS.Z + Math.cos(a) * R * 0.6); camera.lookAt(BOSS.X, 3 + E.t * 0.3, BOSS.Z); drawWeapon = false; $('hud').classList.add('cine');
  if (E.t > 0.2 && !E.b1) { E.b1 = true; banner('MALL SECURED', 'THE STARLIGHT GALLERIA IS QUIET AGAIN'); }
  if (E.t > 3.6 && !E.b2) { E.b2 = true; banner('YOU SURVIVED THE NIGHT', 'MANNEQUIN MAYHEM  ·  NEON EDITION'); }
  if (E.t > 7.5) victory();
}
Object.assign(SFX, {
  bossSlam(d = 20) { if (!A.ctx) return; const t = A.ctx.currentTime, v = clamp(1.2 - d / 70, 0.25, 1); tone('sine', 120, 28, t, 0.9, 1.1 * v); noise(t, 0.5, 0.9 * v, 'lowpass', 900, 120, null, 0.7, 8); noise(t + 0.02, 1.2, 0.35 * v, 'bandpass', 300, 90, A.revIn, 0.6); tone('square', 70, 30, t, 0.35, 0.35 * v, null, 0.002, 400); },
  bossCrack(d = 20) { if (!A.ctx) return; const t = A.ctx.currentTime, v = clamp(1.2 - d / 80, 0.3, 1); noise(t, 0.05, 0.9 * v, 'highpass', 2500, 0, null, 0.7, 12); for (let k = 0; k < 7; k++) noise(t + k * 0.03 + Math.random() * 0.02, 0.06, 0.35 * v, 'bandpass', rand(2500, 6500), 0, null, 3); tone('triangle', 1800, 600, t, 0.25, 0.2 * v); noise(t, 0.6, 0.2 * v, 'highpass', 4000, 0, A.revIn, 0.5); },
  bossBlade(d = 20) { if (!A.ctx) return; const t = A.ctx.currentTime, v = clamp(1.2 - d / 70, 0.3, 1); noise(t, 0.4, 0.6 * v, 'bandpass', 600, 4500, null, 2.5, 4); tone('sawtooth', 220, 880, t, 0.3, 0.12 * v, null, 0.01, 3000); },
  bossCharge(k = 1) { if (!A.ctx) return; const t = A.ctx.currentTime; tone('sawtooth', 55, k === 2 ? 220 : 110, t, 1.1, 0.16, null, 0.3, 900); noise(t, 1.1, 0.12, 'bandpass', 300, 2400, null, 4); },
  bossRoar(k = 0) { if (!A.ctx) return; const t = A.ctx.currentTime; for (const f of [41, 43.6, 61.7]) tone('sawtooth', f, f * (k === 4 ? 0.5 : 0.85), t, 1.6, 0.18, null, 0.08, 700); noise(t, 1.5, 0.35, 'bandpass', 220, 120, null, 1.5, 6); noise(t, 2.0, 0.18, 'lowpass', 600, 0, A.revIn); },
  bossStomp(d = 12) { if (!A.ctx) return; const t = A.ctx.currentTime, v = clamp(1.35 - d / 50, 0.55, 1);
    tone('sine', 90, 42, t, 0.55, 1.05 * v); tone('sine', 180, 85, t, 0.38, 0.7 * v); tone('sine', 270, 130, t, 0.22, 0.32 * v);
    tone('triangle', 55, 32, t, 0.28, 0.4 * v, null, 0.002, 280);
    noise(t, 0.22, 0.85 * v, 'lowpass', 520, 90, null, 0.6, 8); noise(t, 0.14, 0.45 * v, 'bandpass', 220, 70, null, 1.0); noise(t, 0.5, 0.22 * v, 'lowpass', 400, 80, A.revIn, 0.5); },
    bossShatter() { if (!A.ctx) return; const t = A.ctx.currentTime; noise(t, 0.08, 1.0, 'highpass', 1200, 0, null, 0.6, 14); tone('sine', 90, 25, t, 1.3, 1.0); noise(t, 1.8, 0.5, 'lowpass', 1600, 200, null, 0.6, 6); for (let k = 0; k < 26; k++) noise(t + 0.05 + k * 0.045 * Math.random() * 2, 0.07, 0.3, 'bandpass', rand(2000, 7000), 0, null, 3); noise(t, 3, 0.3, 'highpass', 3000, 0, A.revIn, 0.5); }
});
