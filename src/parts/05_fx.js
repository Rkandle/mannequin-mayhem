// ================= PARTICLES / DECALS / EXPLOSIONS =================
class PS {
  constructor(max, size, blending, map, opacity) {
    this.max = max;
    this.i = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.life0 = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.drag = new Float32Array(max);
    this.a0 = new Float32Array(max);
    this.grow = new Float32Array(max);
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -999;
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
    this.mat = new THREE.PointsMaterial({
      size,
      map,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending,
      opacity,
      sizeAttenuation: true,
    });
    this.pts = new THREE.Points(this.geo, this.mat);
    this.pts.frustumCulled = false;
    scene.add(this.pts);
    this.tmp = new THREE.Color();
  }
  emit(p, n, color, spd, grav, life, nrm, drag = 0, a0 = 1, jit = 0) {
    this.tmp.set(color);
    for (let k = 0; k < n; k++) {
      const i = this.i++ % this.max,
        j = i * 3;
      this.pos[j] = p.x + rand(-jit, jit);
      this.pos[j + 1] = p.y + rand(-jit, jit);
      this.pos[j + 2] = p.z + rand(-jit, jit);
      let dx = Math.random() * 2 - 1,
        dy = Math.random() * 2 - 1,
        dz = Math.random() * 2 - 1;
      const l = Math.hypot(dx, dy, dz) || 1;
      dx /= l;
      dy /= l;
      dz /= l;
      if (nrm) {
        dx += nrm.x;
        dy += nrm.y;
        dz += nrm.z;
      }
      const sp = spd * rand(0.3, 1);
      this.vel[j] = dx * sp;
      this.vel[j + 1] = dy * sp;
      this.vel[j + 2] = dz * sp;
      this.life[i] = this.life0[i] = life * rand(0.6, 1);
      this.grav[i] = grav;
      this.drag[i] = drag;
      this.a0[i] = a0;
      this.col[i * 4] = this.tmp.r;
      this.col[i * 4 + 1] = this.tmp.g;
      this.col[i * 4 + 2] = this.tmp.b;
      this.col[i * 4 + 3] = a0;
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      const j = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.pos[j + 1] = -999;
        this.col[i * 4 + 3] = 0;
        continue;
      }
      const dg = Math.exp(-this.drag[i] * dt);
      this.vel[j] *= dg;
      this.vel[j + 1] = this.vel[j + 1] * dg - this.grav[i] * dt;
      this.vel[j + 2] *= dg;
      this.pos[j] += this.vel[j] * dt;
      this.pos[j + 1] += this.vel[j + 1] * dt;
      this.pos[j + 2] += this.vel[j + 2] * dt;
      const f = this.life[i] / this.life0[i];
      this.col[i * 4 + 3] = this.a0[i] * Math.min(1, f * 2.2);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}
const sparks = new PS(500, 0.05, THREE.AdditiveBlending, TEX.dot, 1);
const dust = new PS(700, 0.75, THREE.NormalBlending, TEX.puff, 0.55);
const smokeFx = new PS(260, 0.2, THREE.NormalBlending, TEX.puff, 0.5);
const chips = new PS(400, 0.04, THREE.NormalBlending, TEX.dot, 1);
TEX.confetti = (() => {
  const [c, g] = mkc(16, 16);
  g.fillStyle = '#fff';
  g.beginPath();
  g.moveTo(2, 13);
  g.lineTo(9, 2);
  g.lineTo(14, 11);
  g.closePath();
  g.fill();
  return T(c, true, false);
})(); // plastic shard sprite
const confetti = new PS(900, 0.075, THREE.NormalBlending, TEX.confetti, 1);
const UPV = new V3(0, 1.1, 0);
// shatter: a downed mannequin breaks into plastic / fiberglass shards with a quick cool-white energy flash (no gore)
const SHARD_COLS = [0xf1f1f6, 0xd6d9e6, 0xf5efe4, 0xb8bdd0, 0x8f96b0];
function popFx(p, s = 1) {
  for (const col of SHARD_COLS) confetti.emit(p, 12, col, 5.5 * s, 9, 1.8, UPV, 1.2, 1, 0.2 * s);
  sparks.emit(p, 18, 0x7fe8ff, 6, 3, 0.35);
  sparks.emit(p, 8, 0xffffff, 5, 3, 0.25);
  chips.emit(p, 16, 0xf4efe6, 5, 10, 1.0);
  spawnBoom(p, 2.4 * s, 0.22, 0x6fe8ff);
  flashLight(p.clone(), 260, 0.14, 0x6fe8ff);
}
// tracers: additive neon beams from muzzle to impact
const tracers = [],
  trGeo = new THREE.BoxGeometry(1, 1, 1);
trGeo.translate(0, 0, 0.5);
function spawnTracer(a, b, col, w, life) {
  _spawnTracer(a, b, col, w, life);
  if (w > 0.015) _spawnTracer(a, b, 0xffffff, w * 0.35, life);
}
function _spawnTracer(a, b, col, w, life) {
  let t = tracers.find((x) => x.life <= 0);
  if (!t) {
    if (tracers.length >= 80) t = tracers[0];
    else {
      const m = new THREE.Mesh(
        trGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      m.frustumCulled = false;
      scene.add(m);
      t = { m, life: 0, life0: 0.07 };
      tracers.push(t);
    }
  }
  const d = a.distanceTo(b);
  t.m.position.copy(a);
  t.m.lookAt(b);
  t.m.scale.set(w, w, d);
  t.m.material.color.setHex(col).multiplyScalar(2.6);
  t.m.material.opacity = 1;
  t.life = t.life0 = life || 0.07;
  t.m.visible = true;
  t.end = b.clone();
  t.fromMuzzle = true;
}
function updateTracers(dt) {
  for (const t of tracers) {
    if (t.life <= 0) continue;
    t.life -= dt;
    t.m.material.opacity = Math.max(0, t.life / t.life0);
    if (t.life <= 0) {
      t.m.visible = false;
      continue;
    }
    // keep the beam attached to the muzzle while the player runs: the start follows the current muzzle, the hit end stays put
    if (t.fromMuzzle && t.end && typeof muzzleWorld === 'function' && state === 'playing') {
      muzzleWorld(t.m.position);
      const d = t.m.position.distanceTo(t.end);
      t.m.lookAt(t.end);
      t.m.scale.z = d;
    }
  }
}
function updateParticles(dt) {
  sparks.update(dt);
  dust.update(dt);
  smokeFx.update(dt);
  chips.update(dt);
  confetti.update(dt);
  updateTracers(dt);
}
TEX.decal = (() => {
  const [c, g] = mkc(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,.55)');
  gr.addColorStop(0.5, 'rgba(255,255,255,.14)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(255,255,255,.5)';
  g.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.28;
    g.beginPath();
    g.moveTo(32 + Math.cos(a) * 8, 32 + Math.sin(a) * 8);
    g.lineTo(32 + Math.cos(a) * 20, 32 + Math.sin(a) * 20);
    g.stroke();
  }
  return T(c, true, false);
})();
const decals = [],
  decalGeo = new THREE.PlaneGeometry(0.2, 0.2);
const decalMat = new THREE.MeshBasicMaterial({
    map: TEX.decal,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    fog: true,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }),
  decalMats = {};
let decalIdx = 0;
function addDecal(point, n, col = 0x3ff0ff) {
  const mt = decalMats[col] || (decalMats[col] = decalMat.clone());
  mt.color.setHex(col).multiplyScalar(0.9);
  let m;
  if (decals.length < 120) {
    m = new THREE.Mesh(decalGeo, mt);
    scene.add(m);
    decals.push(m);
  } else {
    m = decals[decalIdx++ % 120];
    m.material = mt;
  }
  m.position.copy(point).addScaledVector(n, 0.012);
  m.lookAt(point.clone().add(n));
  m.rotation.z = Math.random() * 6;
  const s = rand(0.7, 1.3);
  m.scale.set(s, s, s);
}
function impactFx(p, n, enemyHit, col = 0x3ff0ff) {
  if (enemyHit) {
    chips.emit(p, 7, 0xf6f2ea, 3.5, 9, 0.6, n);
    sparks.emit(p, 6, col, 3.5, 6, 0.25, n);
    sparks.emit(p, 2, 0xffffff, 2, 4, 0.15, n);
    return;
  }
  addDecal(p, n, col);
  chips.emit(p, 5, 0x8a7aa0, 3.5, 12, 0.5, n);
  sparks.emit(p, 7, col, 3.5, 8, 0.3, n);
}
// explosions
const booms = [],
  boomMat = () =>
    new THREE.SpriteMaterial({
      map: TEX.fire,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      fog: false,
      color: 0xffffff,
    });
for (let i = 0; i < 6; i++) {
  const sp = new THREE.Sprite(boomMat());
  sp.visible = false;
  scene.add(sp);
  booms.push({ sp, t: 0, dur: 0.5, size: 8, active: false });
}
let fxFlashT = 0,
  fxFlashI = 0;
function spawnBoom(pos, size, dur, tint) {
  const b = booms.find((x) => !x.active) || booms[0];
  b.active = true;
  b.t = 0;
  b.dur = dur;
  b.size = size;
  b.sp.visible = true;
  b.sp.position.copy(pos);
  b.sp.material.color.setHex(tint || 0xffffff);
  b.sp.material.rotation = Math.random() * 6;
}
function updateBooms(dt) {
  for (const b of booms) {
    if (!b.active) continue;
    b.t += dt;
    const k = b.t / b.dur;
    if (k >= 1) {
      b.active = false;
      b.sp.visible = false;
      continue;
    }
    const s = b.size * (0.35 + 0.65 * Math.sqrt(k));
    b.sp.scale.set(s, s, 1);
    b.sp.material.opacity = Math.pow(1 - k, 1.4);
  }
  if (fxFlashT > 0) {
    fxFlashT -= dt;
    LIGHTS.fx.intensity = fxFlashI * Math.max(0, fxFlashT / 0.35);
  } else if (LIGHTS.fx.intensity > 0 && fxFlashI > 0 && fxFlashT <= 0)
    LIGHTS.fx.intensity = Math.max(0, LIGHTS.fx.intensity - dt * 4000);
}
function flashLight(pos, intensity, dur, col) {
  LIGHTS.fx.position.copy(pos);
  LIGHTS.fx.color.setHex(col || 0xffa850);
  fxFlashI = intensity;
  fxFlashT = dur;
  LIGHTS.fx.intensity = intensity;
}
function explosionFx(p) {
  // plasma burst
  spawnBoom(p, 8, 0.45, 0xffc94a);
  spawnBoom(p.clone().add(new V3(0, 0.5, 0)), 5, 0.3, 0xffffff);
  flashLight(p.clone().add(new V3(0, 0.6, 0)), 1200, 0.35, 0xffc94a);
  sparks.emit(p, 46, 0xffd23a, 13, 8, 0.8);
  sparks.emit(p, 30, 0xfff4c0, 9, 5, 0.5);
  sparks.emit(p, 16, 0x7fe8ff, 8, 4, 0.6);
  dust.emit(p, 14, 0x6a6480, 5, -0.3, 1.6, null, 1.5, 0.25, 0.6);
  chips.emit(p, 18, 0x3a3548, 6, 10, 1.2);
}
