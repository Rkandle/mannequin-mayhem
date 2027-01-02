// ================= PLAYER / WEAPON LOGIC =================
const player = {
  pos: new V3(),
  vel: new V3(),
  r: 0.35,
  h: 1.75,
  onGround: true,
  yaw: 0,
  pitch: 0,
  health: 100,
  bob: 0,
  lastFoot: 0,
  shake: 0,
};
const EYE = 1.62,
  keys = {};
let mouseDown = false,
  adsHeld = false,
  mouseDX = 0,
  mouseDY = 0;
const gun = {
  idx: 0,
  fireCd: 0,
  kick: 0,
  bloom: 0,
  ads: 0,
  flashT: 0,
  recoil: 0,
  emptyCd: 0,
  sprint: 0,
  reloading: false,
  reloadT: 0,
  reloadDur: 1,
  sinceShot: 9,
  heat: 0,
  sw: null,
  swapK: 0,
  queued: false,
  queuedT: 0,
  need: 0,
  done: 0,
  adsMax: 0,
};
const curW = () => WDEF[gun.idx];
const raycaster = new THREE.Raycaster(),
  losRay = new THREE.Raycaster();
const _v = new V3(),
  _w = new V3();
function showVM() {
  WDEF.forEach((w, i) => {
    w.vm.g.visible = i === gun.idx;
    w.vm.flashG.visible = false;
  });
}
showVM();
function selectWeapon(i) {
  if (state !== 'playing') return;
  i = (i + WDEF.length) % WDEF.length;
  if (gun.sw ? gun.sw.to === i : i === gun.idx) return;
  // t runs in 'standard swap seconds': a weapon with drawSpeed 2 (Ion Sidearm QuickDraw) advances it twice as fast
  gun.sw = { t: 0, to: i, swapped: false, spd: WDEF[i].drawSpeed || 1 };
  gun.reloading = false;
  gun.queued = false;
  SFX.switch();
}
function startReload() {
  const w = curW(),
    st = w.st;
  if (gun.reloading || st.mag >= w.mag || st.res <= 0 || gun.sw) return;
  gun.reloading = true;
  gun.reloadT = 0;
  gun.done = 0;
  gun.need = Math.min(w.mag - st.mag, st.res);
  gun.reloadDur = w.shell ? 0.45 + gun.need * 0.5 + 0.2 : w.reload;
  gun.reloadWasEmpty = st.mag === 0;
  switch (w.id) {
    case 'rifle':
      SFX.magOut(0.25);
      SFX.magIn(1.0);
      SFX.charge(1.45);
      break;
    case 'ak':
      SFX.magOut(0.3);
      SFX.magIn(1.25);
      SFX.charge(1.75);
      break;
    case 'pistol':
      SFX.magOut(0.2);
      SFX.magIn(0.8);
      SFX.bolt(1.05, true);
      break;
    case 'sniper':
      SFX.bolt(0.1, false);
      for (let k = 0; k < gun.need; k++) SFX.shellIn(0.75 + k * 0.4);
      SFX.bolt(2.55, true);
      break;
    case 'gl':
      SFX.open(0.15);
      SFX.magOut(0.5);
      SFX.shellIn(1.2);
      SFX.open(1.75);
      break;
  }
}
function updateReload(dt) {
  const w = curW(),
    st = w.st;
  if (!gun.reloading) return;
  gun.reloadT += dt;
  if (w.shell) {
    while (gun.done < gun.need && gun.reloadT >= 0.45 + 0.5 * gun.done) {
      st.mag++;
      st.res--;
      gun.done++;
      SFX.shellIn();
    }
    if (gun.done >= gun.need && gun.reloadT >= gun.reloadDur) {
      gun.reloading = false;
      if (gun.reloadWasEmpty) {
        SFX.pump();
        gun.fireCd = Math.max(gun.fireCd, 0.3);
      }
    }
  } else if (gun.reloadT >= gun.reloadDur) {
    const take = Math.min(w.mag - st.mag, st.res);
    st.mag += take;
    st.res -= take;
    gun.reloading = false;
  }
}
function muzzleWorld(out) {
  // Read-only: heat sparks and other effects also ask for the muzzle while running, so this must never change the sprint pose
  // (zeroing gun.sprint here made the sprinting weapon snap up and drop back every time a spark spawned = visible twitch).
  vm.updateMatrixWorld(true);
  curW().vm.muzzle.getWorldPosition(out);
  camera.updateMatrixWorld();
  return camera.localToWorld(out);
}
// Scatter Laser pellet falloff: full damage out to 6 m, smooth (smoothstep) taper from 6 m to 28 m, then a 20% floor beyond 28 m.
function shotgunFalloff(d) {
  const near = 6,
    far = 28,
    floor = 0.2;
  if (d <= near) return 1;
  if (d >= far) return floor;
  const t = (d - near) / (far - near),
    s = t * t * (3 - 2 * t);
  return 1 - (1 - floor) * s;
}
function fire(w, st) {
  const prev = gun.sinceShot;
  G.shots++;
  st.mag--;
  gun.fireCd = w.cd;
  gun.kick = 1;
  gun.sinceShot = 0;
  gun.flashT = 0.045;
  gun.heat = Math.min(gun.heat + 1, 6);
  if (w.launcher) SFX.thoomp();
  else SFX.shot(w.sound);
  if (typeof pulseHaptic === 'function') pulseHaptic(w.id === 'shotgun' ? 'scatter' : 'rifle');
  // Firing out of a sprint: level the muzzle before reading it, so the shot never leaves the lowered, tilted sprint pose
  if (gun.sprint > 0) {
    gun.sprint = 0;
  }
  // refresh the viewmodel pose (run bob / sway included) before the muzzle is read, so the beam leaves the barrel as drawn this frame
  animateVM(0);
  if (!w.launcher && w.id !== 'shotgun' && w.id !== 'sniper') ejectCasing(w);
  wFlash.color.setHex(PAL[w.id].glow);
  wFlash.intensity = 2.2 * w.vm.flash;
  w.vm.flashG.visible = true;
  w.vm.flashG.rotation.z = Math.random() * 6;
  const mp = muzzleWorld(_w.set(0, 0, 0)).clone();
  sparks.emit(mp, w.id === 'shotgun' ? 10 : 3, PAL[w.id].glow, 1.6, 0, 0.12);
  camera.rotation.set(player.pitch + gun.recoil, player.yaw, 0);
  camera.updateMatrixWorld();
  const kickV = w.recV * rand(0.8, 1.2),
    kickH = rand(-w.recH, w.recH);
  const applyKick = () => {
    gun.recoil = Math.min(gun.recoil + kickV, 0.22);
    player.yaw += kickH;
  };
  const aimed = gun.ads > 0.8,
    hs = Math.hypot(player.vel.x, player.vel.z);
  let spread =
    (aimed ? w.spAds : w.spHip) +
    gun.bloom * (aimed ? 0.2 : 1) +
    hs * (aimed ? 0.0003 : w.id === 'sniper' ? 0.006 : 0.0013) +
    (player.onGround ? 0 : 0.02);
  if (prev > 0.35 && gun.bloom < 0.002 && hs < 0.5 && w.id !== 'shotgun')
    spread = aimed ? w.spAds : Math.min(spread, w.spHip * 0.2);
  gun.bloom = Math.min(gun.bloom + w.bloomAdd, w.bloomMax);
  if (w.launcher) {
    launchGrenade(mp);
    applyKick();
    return;
  }
  for (const en of enemies) en.root.updateMatrixWorld(true);
  const n = w.pellets || 1;
  let hitAny = false,
    killed = false,
    headShot = false;
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283,
      r = Math.sqrt(Math.random()) * spread;
    const dir = new V3(Math.cos(a) * r, Math.sin(a) * r, -1)
      .normalize()
      .applyQuaternion(camera.quaternion);
    if (k === 0) {
      LIGHTS.fx.position.copy(camera.position).addScaledVector(dir, 1.5);
    }
    raycaster.set(camera.position, dir);
    raycaster.far = 1500;
    const hits = raycaster.intersectObjects(getShootables(), false);
    spawnTracer(
      mp,
      hits.length ? hits[0].point : camera.position.clone().addScaledVector(dir, 250),
      PAL[w.id].glow,
      w.id === 'sniper' ? 0.045 : w.pellets ? 0.012 : 0.022,
      w.id === 'sniper' ? 0.22 : 0.07,
    );
    if (!hits.length) continue;
    const h = hits[0],
      e = h.object.userData.enemy;
    if (e && !e.dead) {
      const head = h.object.userData.part === 'head';
      let dm = head ? w.hdmg : w.dmg;
      if (w.id === 'shotgun') dm *= shotgunFalloff(h.distance);
      else if (w.range) dm *= clamp(1 - h.distance / w.range, 0.15, 1);
      e._hitMeta = { id: w.id, dist: h.distance, hp: e.hp };
      e.hit(dm, head, dir, 1, h.object);
      if (w.id === 'ak') chainArc(e, dm, dir, h.point);
      impactFx(h.point, dir.clone().negate(), true, PAL[w.id].glow);
      hitAny = true;
      if (head) headShot = true;
      if (e.dead) {
        killed = true;
        noteWeaponKill(w.id);
      } else addScore(w.pellets ? 3 : 10);
    } else {
      const nrm = h.face
        ? h.face.normal.clone().transformDirection(h.object.matrixWorld)
        : dir.clone().negate();
      if (nrm.dot(dir) > 0) nrm.negate();
      impactFx(h.point, nrm, false, PAL[w.id].glow);
      if (typeof playSurfaceImpact === 'function') playSurfaceImpact(h.point);
    }
  }
  applyKick();
  if (w.id === 'shotgun') {
    const f = new V3(0, 0, -1).applyQuaternion(camera.quaternion);
    sparks.emit(
      mp.clone().addScaledVector(f, 0.5),
      16,
      PAL.shotgun.glow,
      7,
      0,
      0.2,
      f.clone().multiplyScalar(2),
    );
  }
  if (hitAny) {
    G.hits++;
    if (headShot) G.heads++;
  }
  if (hitAny) {
    headShot ? SFX.head() : SFX.plastic();
    SFX.tick();
    showHit(killed);
  }
  if (w.id === 'shotgun') {
    setTimeout(() => {
      if (state === 'playing') {
        SFX.pump();
        ejectCasing(w);
      }
    }, 280);
  }
  if (w.id === 'sniper') {
    setTimeout(() => {
      if (state === 'playing') {
        SFX.bolt(0, false);
      }
    }, 400);
    setTimeout(() => {
      if (state === 'playing') {
        ejectCasing(w);
        SFX.bolt(0, true);
      }
    }, 800);
  }
}
// ----- grenades -----
const nades = [],
  nadeGeo = new THREE.SphereGeometry(0.05, 16, 12),
  nadeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffd23a).multiplyScalar(2.6),
    toneMapped: false,
  });
function launchGrenade(mp) {
  const m = new THREE.Mesh(nadeGeo, nadeMat);
  scene.add(m);
  const fwd = new V3(0, 0, -1).applyQuaternion(camera.quaternion),
    right = new V3(1, 0, 0).applyQuaternion(camera.quaternion);
  const eye = camera.position.clone();
  // spawn at the TRUE muzzle (viewmodel tip) when we have it; the old fixed 0.7 m point could land inside a rail collider the barrel was clearly pointing over
  const start = mp
    ? mp.clone()
    : eye
        .clone()
        .addScaledVector(fwd, 0.7)
        .addScaledVector(right, 0.08)
        .add(new V3(0, -0.06, 0));
  const vel = fwd
    .clone()
    .multiplyScalar(28)
    .add(new V3(player.vel.x * 0.4, 0, player.vel.z * 0.4));
  // obstruction check uses the real shot path (eye -> muzzle, then the grenade's own arc in updateNades), not a camera ray, and only the VISIBLE height of railings:
  // aimed over a rail it launches and arcs out; aimed INTO a rail / glass / wall (blocked between eye and muzzle) it still detonates right there (point-blank rule kept)
  const blk = segmentSolidProj(eye, start);
  nades.push({ m, pos: blk ? blk.p : start, vel, life: 5, fwd, boomNow: !!blk });
  player.vel.addScaledVector(fwd, -0.8);
}
function losClear(a, b) {
  const d = b.clone().sub(a),
    L = d.length();
  if (L < 0.01) return true;
  losRay.set(a, d.normalize());
  losRay.far = L - 0.2;
  return losRay.intersectObjects(levelMeshes, false).length === 0;
}
const BLAST_R = 8.5;
function explode(p) {
  explosionFx(p);
  const dp = p.distanceTo(player.pos);
  SFX.explosion(dp, p);
  player.shake = Math.max(player.shake, clamp(1.1 - dp / 40, 0, 1) * 0.9);
  for (const e of enemies.slice()) {
    const c = new V3(e.pos.x, e.pos.y + 0.95 * e.scale, e.pos.z),
      d = c.distanceTo(p);
    if (d > BLAST_R) continue;
    const dir = c.clone().sub(p);
    dir.y = 0;
    if (dir.lengthSq() < 1e-4) dir.set(rand(-1, 1), 0, rand(-1, 1));
    dir.normalize();
    const fall = 1 - d / BLAST_R;
    let dm = 40 + 300 * fall * fall;
    if (!losClear(p.clone().add(new V3(0, 0.3, 0)), c)) dm *= 0.3;
    e.hit(dm, false, dir, 2.2);
    if (!e.dead && fall > 0.2) e.knock(dir, 1.1 + fall);
  }
  const pc = new V3(player.pos.x, player.pos.y + 1, player.pos.z),
    pd = pc.distanceTo(p);
  if (pd < 6.5) {
    const dm = Math.round(95 * (1 - pd / 6.5) * 0.4);
    const dd = pc.clone().sub(p);
    dd.y = 0;
    dd.normalize();
    player.vel.x += dd.x * 6 * (1 - pd / 6.5);
    player.vel.z += dd.z * 6 * (1 - pd / 6.5);
    if (dm > 0) damagePlayer(dm, dd.x * 0.2, dd.z * 0.2);
  }
}
function updateNades(dt) {
  for (let i = nades.length - 1; i >= 0; i--) {
    const n = nades[i];
    n.life -= dt;
    let boom = n.boomNow ? n.pos.clone() : null;
    for (let s = 0; s < 4 && !boom; s++) {
      const h = dt / 4;
      n.vel.y -= 13 * h;
      const np = n.pos.clone().addScaledVector(n.vel, h);
      for (const e of enemies) {
        if (
          Math.abs(np.y - e.pos.y - 0.9 * e.scale) < 1.0 * e.scale &&
          Math.hypot(np.x - e.pos.x, np.z - e.pos.z) < 0.5 * e.scale
        ) {
          boom = np;
          break;
        }
      }
      if (!boom) {
        const sh = segmentSolidProj(n.pos, np);
        if (np.y > CEIL - 0.1) boom = np;
        else if (sh) boom = sh.p;
        else {
          const g = groundAt(np.x, np.z, np.y, 0.05);
          if (np.y <= g + 0.04) boom = new V3(np.x, g + 0.15, np.z);
        }
      }
      if (!boom) n.pos.copy(np);
    }
    if (!boom && n.life <= 0) boom = n.pos.clone();
    n.m.position.copy(n.pos);
    n.m.lookAt(n.pos.clone().add(n.vel));
    n.m.rotateX(Math.PI / 2);
    sparks.emit(n.pos, 2, 0xffd23a, 0.8, 1.5, 0.45);
    if (boom) {
      scene.remove(n.m);
      nades.splice(i, 1);
      explode(boom);
    }
  }
}
// Private-beta Normal baseline: full incoming damage (scale 1.0). Difficulty presets multiply this.
// The previous 0.8 scale was a test-build cushion and is no longer the default.
const PLAYER_DAMAGE_SCALE = 1.0;
function damagePlayer(d, dx, dz) {
  if (state !== 'playing' || G.cine || G.ending) return;
  const scale = PLAYER_DAMAGE_SCALE * (typeof diffNow === 'function' ? diffNow().dmg : 1);
  player.health -= d * scale;
  if (typeof noteDamageBurst === 'function') noteDamageBurst(d * scale);
  player.shake = Math.max(player.shake, 0.3);
  player.vel.x += dx * 5;
  player.vel.z += dz * 5;
  hud.dmg.style.transition = 'none';
  hud.dmg.style.opacity = '0.28';
  requestAnimationFrame(() => {
    hud.dmg.style.transition = 'opacity .7s';
    hud.dmg.style.opacity = '0';
  });
  if (typeof showDamageArc === 'function') showDamageArc(dx, dz);
  SFX.hurt();
  if (player.health <= 0) {
    player.health = 0;
    gameOver();
  }
}
function updatePlayer(dt) {
  const k = keys,
    f = clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + PAD.f, -1, 1),
    st = clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + PAD.st, -1, 1),
    amag = Math.min(1, Math.hypot(f, st));
  const sy = Math.sin(player.yaw),
    cy = Math.cos(player.yaw);
  let wx = -sy * f + cy * st,
    wz = -cy * f - sy * st;
  const l = Math.hypot(wx, wz);
  if (l > 0) {
    wx /= l;
    wz /= l;
  }
  const sprinting = (k.ShiftLeft || k.ShiftRight || PAD.sprint) && f > 0 && !adsHeld && !mouseDown;
  gun.sprint += ((sprinting && l > 0 ? 1 : 0) - gun.sprint) * (1 - Math.exp(-10 * dt));
  let speed = (sprinting ? 8.2 : 5.0) * (PAD.on ? Math.max(amag, 0.0001) : 1);
  if (gun.ads > 0.5) speed *= 0.55;
  const acc = player.onGround ? 14 : 2.5,
    kk = 1 - Math.exp(-acc * dt);
  player.vel.x += (wx * speed - player.vel.x) * kk;
  player.vel.z += (wz * speed - player.vel.z) * kk;
  if (k.Space && player.onGround) {
    player.vel.y = 6.2;
    player.onGround = false;
  }
  player.vel.y -= GRAVITY * dt;
  {
    const sp = Math.hypot(player.vel.x, player.vel.z) * dt,
      n = Math.max(1, Math.min(8, Math.ceil(sp / 0.2))); // sub-step so a fast player/large dt can't tunnel through a mannequin
    for (let i = 0; i < n; i++) {
      moveEntity(player, dt / n);
      collidePlayerMannequins();
    }
  }
  const hs = Math.hypot(player.vel.x, player.vel.z);
  if (player.onGround && hs > 0.5) {
    player.bob += dt * hs * 1.9;
    const fs = Math.floor(player.bob / Math.PI);
    if (fs !== player.lastFoot) {
      player.lastFoot = fs;
      SFX.step();
    }
  }
  const bobY = Math.sin(player.bob * 2) * 0.035 * Math.min(1, hs / 5) * (1 - gun.ads * 0.8);
  player.shake = Math.max(0, player.shake - dt);
  const sh = player.shake * 0.12;
  camera.position.set(
    player.pos.x + rand(-sh, sh),
    player.pos.y + EYE + bobY + rand(-sh, sh),
    player.pos.z,
  );
  gun.recoil *= Math.exp(-(mouseDown && curW().st.mag > 0 ? 2.5 : 7) * dt);
  const w = curW(),
    scoped = w.scope ? gun.ads : 0,
    sway = scoped * (1 + hs * 0.5);
  camera.rotation.set(
    player.pitch +
      gun.recoil +
      Math.sin(G.time * 1.3) * 0.0007 * sway +
      Math.sin(G.time * 0.7) * 0.0004 * gun.ads,
    player.yaw + Math.sin(G.time * 0.9) * 0.0006 * sway,
    0,
  );
  const zoomK = w.scope ? gun.ads * gun.ads * (3 - 2 * gun.ads) : gun.ads;
  const fov = 75 + (w.adsFov - 75) * zoomK + gun.sprint * 6;
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
const SCOPE_EL = $('scope');
function updateGun(dt) {
  const w = curW(),
    st = w.st;
  gun.fireCd -= dt;
  gun.emptyCd -= dt;
  gun.sinceShot += dt;
  gun.queuedT -= dt;
  if (gun.queuedT <= 0) gun.queued = false;
  gun.heat = Math.max(0, gun.heat - dt * 0.8);
  if (gun.sw) {
    gun.sw.t += dt * (gun.sw.spd || 1);
    const t = gun.sw.t;
    if (t < 0.16) gun.swapK = t / 0.16;
    else {
      if (!gun.sw.swapped) {
        gun.sw.swapped = true;
        gun.idx = gun.sw.to;
        showVM();
        gun.fireCd = Math.max(gun.fireCd, 0.1 / (gun.sw.spd || 1));
        updateWeaponList();
      }
      gun.swapK = Math.max(0, 1 - (t - 0.16) / 0.2);
      if (t > 0.36) {
        gun.sw = null;
        gun.swapK = 0;
      }
    }
  }
  const cw = curW();
  // Firing out of a sprint: drop the sprint pose at once so the first shot leaves a raised, level muzzle
  // (otherwise the tracer streaks upward from the lowered, tilted sprint pose while the weapon rises).
  const wantsFire = (cw.auto ? mouseDown : gun.queued || mouseDown) && !gun.sw;
  if (wantsFire && gun.sprint > 0) {
    gun.sprint = 0;
    animateVM(0); // raise the weapon to the level firing pose before fire() reads the muzzle
  }
  const adsT = adsHeld && !gun.reloading && gun.sprint < 0.5 && !gun.sw ? 1 : 0;
  gun.ads += (adsT - gun.ads) * (1 - Math.exp(-(cw.scope ? 7.5 : 12) * dt));
  updateReload(dt);
  const w2 = curW(),
    st2 = w2.st;
  const want = w2.auto ? mouseDown : gun.queued;
  if (want && !gun.sw && gun.sprint < 0.6 && gun.fireCd <= 0) {
    if (gun.reloading && w2.shell && st2.mag > 0) gun.reloading = false;
    if (!gun.reloading) {
      if (st2.mag > 0) {
        fire(w2, st2);
        gun.queued = false;
      } else if (st2.res > 0) startReload();
      else if (gun.emptyCd <= 0) {
        SFX.dry();
        gun.emptyCd = 0.3;
        gun.queued = false;
      }
    }
  }
  // auto-reload (every magazine weapon, incl. the 1-round mortar): once the shot + its recovery (fireCd) and any weapon swap are done and the mag is empty with reserve left,
  // start the reload (animation + sound) without waiting for R / another trigger pull. R still works; switching weapons cancels it and the reload restarts when you switch back.
  {
    const wa = curW(),
      sa = wa.st;
    if (
      state === 'playing' &&
      !G.cine &&
      !G.ending &&
      !gun.reloading &&
      !gun.sw &&
      sa.mag <= 0 &&
      sa.res > 0 &&
      gun.fireCd <= 0
    )
      startReload();
  }
  gun.kick *= Math.exp(-16 * dt);
  gun.bloom *= Math.exp(-5 * dt);
  gun.flashT -= dt;
  if (gun.flashT <= 0) {
    curW().vm.flashG.visible = false;
    wFlash.intensity = 0;
  }
  if (gun.heat > 2.2 && Math.random() < dt * 14) {
    const mp = muzzleWorld(_w.set(0, 0, 0));
    sparks.emit(mp, 1, PAL[curW().id].glow, 0.6, -0.5, 0.4);
  }
  mouseDX *= Math.exp(-10 * dt);
  mouseDY *= Math.exp(-10 * dt);
  animateVM(dt);
  const scopeAlpha = w2.scope && state === 'playing' ? sm(0.55, 0.95, gun.ads) : 0;
  const scopeSmooth = scopeAlpha * scopeAlpha * (3 - 2 * scopeAlpha);
  if (scopeSmooth > 0.005) {
    SCOPE_EL.style.display = 'block';
    SCOPE_EL.style.opacity = scopeSmooth.toFixed(3);
    const scScale = 1.16 - 0.16 * scopeSmooth;
    SCOPE_EL.style.transform = 'scale(' + scScale.toFixed(4) + ')';
  } else {
    SCOPE_EL.style.display = 'none';
    SCOPE_EL.style.opacity = '0';
    SCOPE_EL.style.transform = '';
  }
  // Hide the 3D sniper the moment the #scope overlay starts fading in (ads > 0.55), and keep it hidden until the overlay
  // is fully gone again, so the rifle never shows inside the viewfinder during scope-in or scope-out.
  drawWeapon = !(w2.scope && state === 'playing' && gun.ads > 0.55);
  updateCasings(dt);
}
function rest(m) {
  if (!m.userData.p0) {
    m.userData.p0 = m.position.clone();
  }
  m.position.copy(m.userData.p0);
  m.rotation.set(0, 0, 0);
  m.visible = true;
  return m.userData.p0;
}
const sm = (a, b, x) => clamp((x - a) / (b - a), 0, 1);
function animateVM(dt) {
  const w = curW(),
    b = w.vm,
    P = b.P,
    st = w.st,
    hsp = Math.hypot(player.vel.x, player.vel.z) / 5,
    amb = 1 - gun.ads * 0.9,
    rl = gun.reloading;
  const p = rl ? clamp(gun.reloadT / gun.reloadDur, 0, 1) : -1,
    c = gun.sinceShot;
  const adsPose = w.scope ? gun.ads * gun.ads * (3 - 2 * gun.ads) : gun.ads;
  vm.position.lerpVectors(w.hipV, w.ads, adsPose);
  if (typeof updateWeaponNeon === 'function') updateWeaponNeon(dt, G.time, gun.heat, gun.kick, rl);
  // Photon Rifle digital reflex dot: lit only while aiming down sights
  if (typeof REFLEX_DOTS !== 'undefined') {
    const dotOn = w.id === 'rifle' && gun.ads > 0.55 && state === 'playing';
    for (const d of REFLEX_DOTS) d.visible = dotOn;
  }
  vm.position.x +=
    (Math.cos(player.bob) * 0.012 * hsp - mouseDX * 0.0004 + Math.sin(G.time * 1.1) * 0.0009) * amb;
  vm.position.y +=
    (-Math.abs(Math.sin(player.bob)) * 0.012 * hsp +
      mouseDY * 0.0004 +
      Math.sin(G.time * 1.7) * 0.0009) *
      amb -
    gun.sprint * 0.05;
  vm.position.z += gun.kick * w.kick * (gun.ads > 0.5 ? 0.6 : 1);
  vm.rotation.set(
    gun.kick * 0.05 * (gun.ads > 0.5 ? 0.5 : 1) - gun.sprint * 0.35,
    gun.sprint * 0.7 + mouseDX * 0.0006 * amb,
    gun.sprint * 0.25,
  );
  vm.position.y -= gun.swapK * gun.swapK * 0.35;
  vm.rotation.x -= gun.swapK * 0.7;
  vm.rotation.z += gun.swapK * 0.3;
  let dip = 0;
  if (rl && !w.shell) dip = Math.sin(Math.PI * p);
  if (rl && w.shell)
    dip = sm(0, 0.2, gun.reloadT) * (1 - sm(gun.reloadDur - 0.25, gun.reloadDur, gun.reloadT));
  vm.rotation.x -= dip * (w.id === 'pistol' ? 0.25 : 0.3);
  vm.rotation.z += dip * (w.id === 'shotgun' || w.id === 'sniper' ? 0.55 : 0.6);
  vm.position.y -= dip * 0.07;
  switch (w.id) {
    case 'rifle': {
      const m = P.mag,
        p0 = rest(m);
      if (rl) {
        if (p > 0.15 && p < 0.4) m.position.y = p0.y - (0.35 * (p - 0.15)) / 0.25;
        else if (p >= 0.4 && p < 0.5) m.visible = false;
        else if (p >= 0.5 && p < 0.75) m.position.y = p0.y - 0.35 * (1 - (p - 0.5) / 0.25);
      }
      const c0 = rest(P.chandle);
      if (rl && p > 0.8 && p < 0.95)
        P.chandle.position.z = c0.z + 0.045 * Math.sin((Math.PI * (p - 0.8)) / 0.15);
      break;
    }
    case 'ak': {
      const m = P.mag,
        p0 = rest(m);
      if (rl) {
        if (p > 0.1 && p < 0.3) m.rotation.x = (0.8 * (p - 0.1)) / 0.2;
        else if (p >= 0.3 && p < 0.45) {
          m.rotation.x = 0.8;
          m.position.y = p0.y - (0.4 * (p - 0.3)) / 0.15;
        } else if (p >= 0.45 && p < 0.5) m.visible = false;
        else if (p >= 0.5 && p < 0.72) {
          const u = 1 - (p - 0.5) / 0.22;
          m.rotation.x = 0.8 * u;
          m.position.z = p0.z - 0.06 * u;
          m.position.y = p0.y - 0.07 * u;
        }
      }
      const c0 = rest(P.chandle);
      if (rl && p > 0.8 && p < 0.94)
        P.chandle.position.z = c0.z + 0.05 * Math.sin((Math.PI * (p - 0.8)) / 0.14);
      break;
    }
    case 'pistol': {
      P.slide.position.z = gun.kick * 0.03 + (st.mag === 0 && !rl ? 0.03 : 0);
      if (rl && p > 0.8)
        P.slide.position.z = 0.03 * Math.sin(Math.PI * clamp((p - 0.8) / 0.15, 0, 1));
      break;
    }
    case 'shotgun': {
      P.pump.position.z =
        !rl && c > 0.25 && c < 0.75 ? 0.09 * Math.sin((Math.PI * (c - 0.25)) / 0.5) : 0;
      if (rl && gun.reloadT > 0.2) {
        const ph = ((gun.reloadT - 0.2) / 0.5) % 1;
        P.shell.visible = gun.done < gun.need;
        P.shell.position.set(
          0.01,
          -0.13 + 0.09 * Math.min(1, ph / 0.8),
          0.17 - 0.13 * Math.min(1, ph / 0.8),
        );
        P.shell.rotation.set(-0.5, 0, 0);
      } else P.shell.visible = false;
      break;
    }
    case 'sniper': {
      let hr = 0,
        bz = 0;
      if (!rl) {
        if (c > 0.35) {
          const u = (c - 0.35) / 0.8;
          if (u < 0.2) hr = u / 0.2;
          else if (u < 0.45) {
            hr = 1;
            bz = (u - 0.2) / 0.25;
          } else if (u < 0.7) {
            hr = 1;
            bz = 1 - (u - 0.45) / 0.25;
          } else if (u < 1) hr = 1 - (u - 0.7) / 0.3;
        }
      } else {
        hr = sm(0, 0.1, p) * (1 - sm(0.9, 1, p));
        bz = sm(0.1, 0.2, p) * (1 - sm(0.8, 0.9, p));
      }
      const b0 = rest(P.bolt);
      P.handle.rotation.z = hr * 1.25;
      P.bolt.position.z = b0.z + bz * 0.085;
      if (rl && p > 0.22 && p < 0.78) {
        const ph = ((p - 0.22) / 0.18) % 1;
        P.shell.visible = true;
        P.shell.position.set(
          0.0,
          -0.07 + 0.08 * Math.min(1, ph / 0.8),
          0.2 - 0.16 * Math.min(1, ph / 0.8),
        );
        P.shell.rotation.set(0.3, 0, 0);
      } else P.shell.visible = false;
      break;
    }
    case 'gl': {
      const open = rl ? sm(0, 0.2, p) * (1 - sm(0.75, 0.92, p)) : 0;
      P.barrel.rotation.x = -0.5 * open;
      P.shell.visible = false;
      if (rl) {
        if (p > 0.25 && p < 0.48) {
          const u = (p - 0.25) / 0.23;
          P.shell.visible = true;
          P.shell.position.set(0.01 * u, 0.03 + 0.16 * u, 0.05 + 0.12 * u);
          P.shell.rotation.set(-0.4 * u, 0, 0.8 * u);
        } else if (p > 0.5 && p < 0.72) {
          const u = (p - 0.5) / 0.22;
          P.shell.visible = true;
          P.shell.position.set(0, -0.11 + 0.13 * u, 0.14 - 0.09 * u);
          P.shell.rotation.set(0, 0, 0);
        }
      }
      break;
    }
  }
}
// ================= PICKUPS =================
const pickups = [],
  pickGeo = new THREE.BoxGeometry(0.42, 0.28, 0.3),
  ringGeo = new THREE.RingGeometry(0.4, 0.5, 24);
function pickTex(kind) {
  const [c, g] = mkc(128, 96);
  const col = kind === 'health' ? '#5dffb0' : '#3ff0ff';
  g.fillStyle = '#160a2c';
  g.fillRect(0, 0, 128, 96);
  g.shadowColor = col;
  g.shadowBlur = 12;
  g.fillStyle = col;
  if (kind === 'health') {
    g.fillRect(52, 18, 24, 60);
    g.fillRect(34, 36, 60, 24);
  } else {
    g.beginPath();
    g.moveTo(72, 8);
    g.lineTo(38, 54);
    g.lineTo(60, 54);
    g.lineTo(52, 88);
    g.lineTo(90, 38);
    g.lineTo(67, 38);
    g.closePath();
    g.fill();
  }
  g.shadowBlur = 0;
  g.strokeStyle = col;
  g.lineWidth = 5;
  g.strokeRect(3, 3, 122, 90);
  return T(c, true, false);
}
const pickMats = {
  health: (() => {
    const t = pickTex('health');
    return new THREE.MeshStandardMaterial({
      map: t,
      roughness: 0.4,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: 1.2,
    });
  })(),
  ammo: (() => {
    const t = pickTex('ammo');
    return new THREE.MeshStandardMaterial({
      map: t,
      roughness: 0.4,
      emissive: 0xffffff,
      emissiveMap: t,
      emissiveIntensity: 1.2,
    });
  })(),
};
const ringMats = {
  health: new THREE.MeshBasicMaterial({
    color: 0xff3fb4,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
  ammo: new THREE.MeshBasicMaterial({
    color: 0x3ff0ff,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
};
function spawnPickup(type, x, y, z, life) {
  const fixed = x == null;
  if (fixed) {
    const s = pick(PICK_SPOTS);
    x = s[0] + rand(-1, 1);
    y = s[1];
    z = s[2] + rand(-1, 1);
  }
  const g = new THREE.Group(),
    b = new THREE.Mesh(pickGeo, pickMats[type]);
  b.position.y = 0.5;
  b.castShadow = true;
  g.add(b);
  const ring = new THREE.Mesh(ringGeo, ringMats[type]);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);
  g.position.set(x, y, z);
  scene.add(g);
  pickups.push({ type, g, b, life: life || 1e9, t: Math.random() * 6 });
}
function updatePickups(dt) {
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.t += dt;
    p.life -= dt;
    p.b.rotation.y += dt * 1.5;
    p.b.position.y = 0.5 + Math.sin(p.t * 3) * 0.06;
    const d = Math.hypot(player.pos.x - p.g.position.x, player.pos.z - p.g.position.z),
      dy = Math.abs(player.pos.y - p.g.position.y);
    let take = false;
    if (d < 1.2 && dy < 1.5) {
      if (p.type === 'health' && player.health < 100) {
        player.health = Math.min(100, player.health + 35);
        take = true;
        toast('+35 HEALTH');
      }
      if (p.type === 'ammo') {
        for (const w of WDEF) w.st.res = Math.min(w.resMax, w.st.res + Math.ceil(w.resMax * 0.4));
        take = true;
        toast('ENERGY CELLS RESTORED · ALL WEAPONS');
      }
    }
    if (take) SFX.pickup();
    if (take || p.life <= 0) {
      scene.remove(p.g);
      pickups.splice(i, 1);
    }
  }
}
// ================= GAME FLOW =================
const G = {
  wave: 0,
  level: 0,
  score: 0,
  kills: 0,
  toSpawn: 0,
  spawnT: 0,
  intermission: 0,
  time: 0,
  startDelay: 0,
  shots: 0,
  hits: 0,
  heads: 0,
  played: 0,
};
// NEON EDITION: waves are grouped into 5 levels (zones), each with its own soundtrack
const FINAL_WAVE = 10,
  WAVES_PER_LEVEL = 2,
  levelOf = (n) => Math.min(5, Math.ceil(Math.max(n, 1) / WAVES_PER_LEVEL));
const LEVELS = [
  null,
  {
    name: 'Atrium After Dark',
    zone: (p) => p[0] > -76 && p[0] < 44 && p[1] < 1 && Math.abs(p[2]) < 92,
  },
  {
    name: 'Food Court Frenzy',
    zone: (p) => (p[0] >= 44 && p[1] < 1) || (p[1] > 4 && p[1] < 8 && p[0] >= 44),
  },
  { name: 'Anchor Store Assault', zone: (p) => p[0] <= -76 || Math.abs(p[2]) >= 92 },
  { name: 'Skyline Meltdown', zone: (p) => p[1] > 4 },
  { name: 'Closing Time', zone: null },
];
const ZONES = {};
const zoneList = (lv) => {
  if (!(lv in ZONES))
    ZONES[lv] = LEVELS[lv] && LEVELS[lv].zone ? SPAWNS.filter(LEVELS[lv].zone) : null;
  return ZONES[lv];
};
// Private-beta Normal chase boost is 1.15 on level 1, growing 3% per level. Difficulty scales speed on top.
// The previous 1.35 boost was a faster test-build setting. Chase is still capped under the player's sprint.
const CHASE_BOOST_L1 = 1.15,
  CHASE_BOOST_PER_LEVEL = 1.03,
  CHASE_RUN_CAP = 7.9,
  chaseBoost = (n) =>
    CHASE_BOOST_L1 *
    Math.pow(CHASE_BOOST_PER_LEVEL, levelOf(n) - 1) *
    (typeof BETA_READY !== 'undefined' && BETA_READY ? diffNow().spd * (diffNow().chase / 1.15) : 1);
function enemyStats(n, ft) {
  const elite = ft === 'elite',
    ranged = ft === 'ranged',
    big = elite || (ft ? ft === 'big' : n >= 4 && Math.random() < Math.min(0.08 + n * 0.01, 0.2)),
    fast = ft
      ? ft === 'fast'
      : !big && !ranged && n >= 2 && Math.random() < Math.min(0.06 * n, 0.35),
    type = elite ? 'elite' : ranged ? 'ranged' : big ? 'big' : fast ? 'fast' : 'norm',
    boost = chaseBoost(n);
  return {
    type,
    hp:
      (70 + n * 14) *
      (elite ? 4.2 : big ? 2.6 : fast ? 0.8 : ranged ? 0.9 : 1) *
      (typeof diffMul === 'function' ? diffMul('hp') : 1),
    walk: Math.min(1.25 + n * 0.12, 2.8) * (fast ? 1.4 : 1) * (big ? 0.8 : 1) * boost,
    run: Math.min(
      Math.min(3.3 + n * 0.25, 6.0) * (fast ? 1.25 : 1) * (big ? 0.75 : 1) * boost,
      CHASE_RUN_CAP,
    ),
    dmg: (10 + n * 1.5) * (elite ? 1.6 : big ? 1.8 : 1),
    scale: elite ? 1.7 : big ? 1.3 : fast ? 0.93 : 1,
    shielded: !elite && !ranged && !big && n >= 3 && Math.random() < 0.12,
  };
}
function spawnEnemy(display, forcePos, forceType) {
  const list = display ? DISPLAY : SPAWNS;
  let best = null,
    bd = -1;
  if (forcePos) best = forcePos;
  else
    for (let t = 0; t < 30; t++) {
      const zl = display ? null : zoneList(G.level),
        p = zl && zl.length > 3 && t < 18 ? pick(zl) : pick(list),
        d =
          Math.hypot(p[0] - player.pos.x, p[2] - player.pos.z) + Math.abs(p[1] - player.pos.y) * 2;
      if (
        enemies.some(
          (e) => Math.hypot(e.pos.x - p[0], e.pos.z - p[2]) < 1.2 && Math.abs(e.pos.y - p[1]) < 2,
        )
      )
        continue;
      if (blocked(p[0], p[2], p[1], p[1] + 2.2, 0.5)) continue;
      if (d > 16 && d < (t < 20 ? 55 : 120)) {
        best = p;
        break;
      }
      if (d > bd) {
        bd = d;
        best = p;
      }
    }
  if (!best) return null;
  const st = enemyStats(Math.max(G.wave, 1), forceType);
  const sr = MANNEQUIN.RADIUS * st.scale + 0.04,
    sh = MANNEQUIN.HEIGHT * st.scale;
  let sx = best[0],
    sz = best[2];
  if (!forcePos) {
    const jx = best[0] + rand(-0.5, 0.5),
      jz = best[2] + rand(-0.5, 0.5);
    if (!blocked(jx, jz, best[1], best[1] + sh, sr)) {
      sx = jx;
      sz = jz;
    }
  }
  const e = new Mannequin(
    sx,
    best[1],
    sz,
    Object.assign(st, {
      wake: display ? rand(5, 20) : rand(0.6, 2.2),
      wakeDist: display ? 8 : 25,
      facing: display ? rand(0, 6.28) : Math.atan2(-best[0] * 0.3, -best[2]),
      shielded: !!st.shielded,
    }),
  );
  enemies.push(e);
  shootDirty = true;
  return e;
}
function startWave(n, opt) {
  const keepAmmo = opt && opt.keepAmmo;
  const lv = levelOf(n),
    newLevel = lv !== G.level;
  G.wave = n;
  G.level = lv;
  G.toSpawn = Math.round((6 + n * 4) * (typeof diffMul === 'function' ? diffMul('wave') : 1));
  G.spawnT = 2.5 * (typeof diffMul === 'function' ? diffMul('spawn') : 1);
  A.intensity = clamp(0.2 + 0.45 * ((n - 1) % WAVES_PER_LEVEL) + lv * 0.08, 0, 1);
  const disp = Math.min(4 + n, 12);
  for (let i = 0; i < disp && G.toSpawn > 0; i++) if (spawnEnemy(true)) G.toSpawn--;
  const L = LEVELS[lv];
  if (n > 1 && !keepAmmo) {
    spawnPickup('health');
    if (n % 2 === 0 && !(typeof diffNow === 'function' && diffNow().pick < 0.65)) spawnPickup('health');
    if (typeof diffNow === 'function' && diffNow().pick > 1.2) spawnPickup('health');
    spawnPickup('ammo');
    spawnPickup('ammo');
    if (typeof diffNow === 'function' && diffNow().pick < 0.8) {
      /* Hard drops fewer random pickups via die(); wave ammo stays so the run remains finishable. */
    }
    for (const w of WDEF) w.st.res = Math.min(w.resMax, w.st.res + Math.ceil(w.resMax * 0.1));
  }
  if (newLevel) {
    levelStart(lv);
    if (!keepAmmo) snapshotLevel(false);
    banner(
      'LEVEL ' + lv,
      L.name.toUpperCase() + '  ·  ' + (lv === 5 ? 'FINAL LEVEL' : 'LEVEL ' + lv + ' OF 5'),
    );
    playTrack(lv);
    paLevelStart();
    setTimeout(() => {
      if (state === 'playing') toast('♪ NOW PLAYING  ·  ' + TRACKS[lv].name.toUpperCase());
    }, 1600);
    if (lv === 5 && typeof carryOverBrief === 'function')
      setTimeout(() => {
        if (state === 'playing') carryOverBrief();
      }, 3400);
  } else
    banner(
      'WAVE ' + n,
      L.name.toUpperCase() +
        '  ·  ' +
        pick([
          'CONTACTS INBOUND',
          'HOLD THE ATRIUM',
          'STAY MOBILE',
          'ALL UNITS ACTIVE',
          'MAINTAIN FIRE',
          'SECURE THE CONCOURSE',
        ]),
    );
  SFX.wave();
}
function updateWaves(dt) {
  if (G.boss) {
    updateBossFight(dt);
    return;
  }
  if (G.bossPending > 0) {
    G.bossPending -= dt;
    if (G.bossPending <= 0) startBoss();
    return;
  }
  if (G.startDelay > 0) {
    G.startDelay -= dt;
    if (G.startDelay <= 0) startWave(1);
    return;
  }
  if (G.intermission > 0) {
    G.intermission -= dt;
    if (G.intermission <= 0) startWave(G.wave + 1);
    return;
  }
  G.spawnT -= dt;
  const maxAlive = Math.min(8 + G.wave * 2, 26);
  if (G.toSpawn > 0 && enemies.length < maxAlive && G.spawnT <= 0) {
    const wantRanged =
      G.wave >= 2 &&
      typeof rangedAlive === 'function' &&
      rangedAlive() < RANGED_CAP &&
      (typeof meleeHunters === 'function' ? meleeHunters() >= 4 || Math.random() < 0.22 : false);
    let spawned = null;
    if (wantRanged) {
      const spot = pickBalconySpot();
      if (spot) spawned = spawnEnemy(false, spot, 'ranged');
    }
    if (!spawned) spawned = spawnEnemy(false);
    if (spawned) G.toSpawn--;
    const base = Math.max(0.6, 2.4 - G.wave * 0.15);
    G.spawnT =
      base *
      (typeof directorSpawnMul === 'function' ? directorSpawnMul() : 1) *
      (typeof diffMul === 'function' ? diffMul('spawn') : 1);
  }
  if (G.eliteFight) return;
  if (G.toSpawn <= 0 && enemies.length === 0 && G.wave >= FINAL_WAVE) {
    G.bossPending = 6;
    G.score += 250 * G.wave;
    showResults(G.level, 'Something huge is waking up in the food court');
    SFX.pickup();
    return;
  }
  if (G.toSpawn <= 0 && enemies.length === 0) {
    if (G.wave === 6 && !G.eliteDone) {
      G.eliteDone = true;
      G.eliteFight = true;
      G.elitePending = true;
      spawnElite();
      return;
    }
    G.intermission = 7;
    const bonus = 250 * G.wave;
    G.score += bonus;
    if (levelOf(G.wave + 1) !== G.level) {
      G.intermission = 10;
      showResults(G.level);
    } else {
      banner('WAVE ' + G.wave + ' CLEARED', '+' + bonus + ' BONUS  ·  NEXT WAVE IN 7');
      paWaveCleared();
    }
    SFX.pickup();
  }
}
function clearWorld() {
  for (const e of enemies) {
    scene.remove(e.root);
    for (const m of e.mats) if (typeof disposeManneMat === 'function') disposeManneMat(m);
    else m.dispose();
  }
  enemies.length = 0;
  for (const g of debris) {
    for (const m of g.meshes) scene.remove(m);
    for (const mt of g.mats) if (typeof disposeManneMat === 'function') disposeManneMat(mt);
    else mt.dispose();
  }
  debris.length = 0;
  for (const p of pickups) scene.remove(p.g);
  pickups.length = 0;
  for (const n of nades) scene.remove(n.m);
  nades.length = 0;
  if (typeof clearBolts === 'function') clearBolts();
  shootDirty = true;
}
function resetGame() {
  clearWorld();
  player.pos.set(START[0], START[1], START[2]);
  player.vel.set(0, 0, 0);
  player.yaw = -Math.PI / 2;
  player.pitch = 0;
  player.health = 100;
  player.shake = 0;
  for (const w of WDEF) {
    w.st.mag = w.mag;
    w.st.res = w.res0;
  }
  Object.assign(gun, {
    idx: 0,
    fireCd: 0,
    kick: 0,
    bloom: 0,
    ads: 0,
    flashT: 0,
    recoil: 0,
    sprint: 0,
    reloading: false,
    sw: null,
    swapK: 0,
    queued: false,
    sinceShot: 9,
    heat: 0,
  });
  showVM();
  updateWeaponList();
  Object.assign(G, {
    wave: 0,
    level: 0,
    score: 0,
    kills: 0,
    toSpawn: 0,
    spawnT: 0,
    intermission: 0,
    startDelay: 1.5,
    shots: 0,
    hits: 0,
    heads: 0,
    played: 0,
    boss: false,
    bossPending: 0,
    bossDefeated: false,
    cine: null,
    ending: null,
    won: false,
    levelSnap: null,
    eliteDone: false,
    eliteFight: false,
    elitePending: false,
  });
  paReset();
  boss = null;
  clearBossFx();
  $('hud').classList.remove('cine');
  for (const id of ['bossHud', 'bossCard']) {
    const el = $(id);
    if (el) el.classList.remove('show');
  }
  A.intensity = 0;
  polishReset();
  levelStart(1);
  spawnPickup('health', -56, 0, 4);
  spawnPickup('ammo', -66, 0, -6);
  banner('GET READY', 'STARLIGHT GALLERIA  ·  AFTER HOURS');
  mouseDown = false;
  adsHeld = false;
}
function snapshotLevel(bossFight) {
  G.levelSnap = {
    boss: !!bossFight,
    level: bossFight ? 5 : Math.max(G.level, 1),
    wave0: bossFight ? 0 : (Math.max(G.level, 1) - 1) * WAVES_PER_LEVEL + 1,
    health: player.health,
    yaw: player.yaw,
    pitch: player.pitch,
    pos: [player.pos.x, player.pos.y, player.pos.z],
    gunIdx: gun.idx,
    ammo: WDEF.map((w) => ({ mag: w.st.mag, res: w.st.res })),
    score: G.score,
    kills: G.kills,
    shots: G.shots,
    hits: G.hits,
    heads: G.heads,
    played: G.played,
  };
  if (typeof persistSave === 'function') persistSave();
}
function restoreSnap(s) {
  player.health = s.health;
  player.vel.set(0, 0, 0);
  player.shake = 0;
  player.onGround = true;
  player.yaw = s.yaw;
  player.pitch = s.pitch;
  for (let i = 0; i < WDEF.length; i++) {
    WDEF[i].st.mag = s.ammo[i].mag;
    WDEF[i].st.res = s.ammo[i].res;
  }
  Object.assign(gun, {
    idx: s.gunIdx,
    fireCd: 0,
    kick: 0,
    bloom: 0,
    ads: 0,
    flashT: 0,
    recoil: 0,
    sprint: 0,
    reloading: false,
    sw: null,
    swapK: 0,
    queued: false,
    sinceShot: 9,
    heat: 0,
  });
  selectWeapon(s.gunIdx);
  showVM();
  updateWeaponList();
  G.score = s.score;
  G.kills = s.kills;
  G.shots = s.shots;
  G.hits = s.hits;
  G.heads = s.heads;
  G.played = s.played;
  mouseDown = false;
  adsHeld = false;
  for (const k in keys) keys[k] = false;
  polishReset();
}
function cleanFightState() {
  paReset();
  clearWorld();
  clearBossFx();
  boss = null;
  G.cine = null;
  G.ending = null;
  G.won = false;
  G.boss = false;
  G.bossPending = 0;
  G.bossDefeated = false;
  G.toSpawn = 0;
  G.spawnT = 0;
  G.intermission = 0;
  G.startDelay = 0;
  $('hud').classList.remove('cine');
  SCOPE_EL.style.display = 'none';
  for (const id of ['bossHud', 'bossCard']) {
    const el = $(id);
    if (el) el.classList.remove('show');
  }
  if (A.music) {
    A.music.gain.cancelScheduledValues(0);
    A.music.gain.value = musicLevel();
  }
}
function restartLevel(noLock) {
  initAudio();
  const s = G.levelSnap;
  if (!s) {
    startGame(noLock);
    return;
  }
  cleanFightState();
  restoreSnap(s);
  state = 'playing';
  showScreen(null);
  if (s.boss) {
    // restoreSnap already restored the health / ammo the player carried into the boss fight, and startBoss keeps them;
    // startBoss then rebuilds the colossus at full HP with clear wave flags and re-snapshots those carried-in values
    startBoss();
    if (noLock) {
      G.cine = null;
      if (boss) {
        boss.state = 'fight';
        boss.headYaw = 0;
      }
      $('hud').classList.remove('cine');
      drawWeapon = true;
    }
  } else {
    player.pos.set(START[0], START[1], START[2]);
    player.yaw = -Math.PI / 2;
    player.pitch = 0;
    G.level = 0;
    G.wave = 0;
    startWave(s.wave0, { keepAmmo: true });
  }
  if (!noLock) lockPointer();
}
const getBest = () => {
    try {
      const id = typeof loadDiffId === 'function' ? loadDiffId() : 'normal';
      const keyed = localStorage.getItem('mmneon_beta_best_' + id);
      if (keyed != null && keyed !== '') return +keyed || 0;
      if (id === 'normal') return +localStorage.getItem('mmneon_beta_best') || 0;
      return 0;
    } catch (e) {
      return 0;
    }
  },
  setBest = (v) => {
    try {
      const id = typeof loadDiffId === 'function' ? loadDiffId() : 'normal';
      localStorage.setItem('mmneon_beta_best_' + id, v);
    } catch (e) {}
  };
let pausedAt = 0;
function showScreen(id) {
  for (const s of ['title', 'controls', 'pause', 'over', 'settings'])
    $(s).classList.toggle('show', s === id);
  $('hud').classList.toggle('show', state === 'playing' || state === 'paused');
}
function lockPointer() {
  const el = renderer.domElement;
  if (!el.requestPointerLock) return;
  const fallback = () => {
    try {
      const p = el.requestPointerLock();
      if (p && p.catch)
        p.catch(() => {
          if (!PAD.on) toast('CLICK THE SCREEN TO CAPTURE THE MOUSE');
        });
    } catch (e) {}
  };
  if (PREF.rawInput) {
    try {
      const p = el.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) p.catch(() => fallback());
      return;
    } catch (e) {
      fallback();
      return;
    }
  }
  fallback();
}
function startGame(noLock) {
  if (typeof DAILY !== 'undefined' && !DAILY.keep) {
    DAILY.on = false;
    if (typeof clearDailySeed === 'function') clearDailySeed();
  }
  if (typeof DAILY !== 'undefined') DAILY.keep = false;
  initAudio();
  playTrack(1);
  resetGame();
  state = 'playing';
  showScreen(null);
  if (typeof warmGameplay === 'function') warmGameplay();
  if (!noLock) lockPointer();
}
function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  pausedAt = performance.now();
  PAD.fi = 0;
  mouseDown = false;
  adsHeld = false;
  for (const k in keys) keys[k] = false;
  SCOPE_EL.style.display = 'none';
  showScreen('pause');
  if (typeof applyMusicGain === 'function') applyMusicGain(0.04);
  else if (A.music) {
    A.music.gain.cancelScheduledValues(0);
    A.music.gain.value = musicLevel();
  }
}
function resumeGame(noLock) {
  if (state !== 'paused') return;
  state = 'playing';
  showScreen(null);
  if (typeof ensureAudioRunning === 'function') ensureAudioRunning(true);
  else {
    if (A.music) {
      A.music.gain.cancelScheduledValues(0);
      A.music.gain.value = musicLevel();
    }
    if (A.ctx && A.ctx.state !== 'running') A.ctx.resume();
    if (typeof musicTick === 'function') musicTick();
  }
  if (!noLock) lockPointer();
  // Pointer lock is requested asynchronously; browsers (Firefox in particular) may finish or refuse it later.
  // Re-assert the playing music level shortly after resuming so a late lock change can never leave it dipped.
  if (typeof ensureAudioRunning === 'function') {
    setTimeout(() => {
      if (state === 'playing') ensureAudioRunning(true);
    }, 120);
    setTimeout(() => {
      if (state === 'playing') ensureAudioRunning(true);
    }, 450);
  }
}
function setOverText(win) {
  $('overEyebrow').textContent = win ? 'Closing time \u00b7 12:00 AM' : 'Store closing';
  $('overTitle').textContent = win ? 'Mall Secured' : 'Mall Closed';
  $('overTag').textContent = win
    ? 'The Colossus lies in neon shards across the food court. Every display is down. The Starlight Galleria is quiet again.'
    : 'Concourse overrun. Mannequin activity logged. Reset and redeploy.';
  $('overCredit').classList.toggle('on', !!win);
  $('over').classList.toggle('win', !!win);
  const again = $('againBtn');
  if (again) again.textContent = win ? 'PLAY AGAIN' : 'RESTART LEVEL';
  const menu = $('menuBtn');
  if (menu) menu.textContent = 'MAIN MENU';
  const keys = $('overKeys');
  if (keys) {
    keys.textContent = win
      ? 'ENTER to play again  ·  M or ESC for the menu'
      : 'R or ENTER to restart  ·  M or ESC for the menu';
    keys.style.display = '';
  }
}
function victory() {
  G.won = true;
  G.ending = null;
  $('hud').classList.remove('cine');
  gameOver(true);
}
function gameOver(win) {
  if (!win && typeof noteDeath === 'function') noteDeath();
  if (!win && typeof clearSave === 'function' && !DAILY.on) {
    /* keep the level snapshot so Continue can resume the current level */
  }
  setOverText(!!win);
  if (win && typeof clearSave === 'function') clearSave();
  if (typeof clearDailySeed === 'function' && DAILY.on) {
    /* keep seed until results are shown */
  }
  state = 'over';
  mouseDown = false;
  adsHeld = false;
  win ? SFX.wave() : SFX.over();
  SCOPE_EL.style.display = 'none';
  const prevBest = getBest(),
    best = Math.max(prevBest, G.score);
  setBest(best);
  if (A.music) {
    A.music.gain.cancelScheduledValues(0);
    A.music.gain.value = musicLevel();
  }
  const acc = G.shots ? Math.round((100 * G.hits) / G.shots) : 0,
    secs = Math.round(G.played),
    tm = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'),
    fmt = (v) => Number(v).toLocaleString('en-US');
  const tile = (v, l, hl, mayhem) =>
    `<div class="st${hl ? ' hl' : ''}${mayhem ? ' mayhem' : ''}"><b>${v}</b><span>${l}</span></div>`;
  $('overStats').innerHTML =
    tile(fmt(G.score), 'Score', true) +
    (win
      ? tile('Defeated', 'The Colossus', true)
      : tile(Math.max(G.level, 1) + ' / 5' + (G.boss ? ' + boss' : ''), 'Level reached')) +
    tile(G.kills, 'Mannequins cleared') +
    tile(acc + '%', 'Accuracy') +
    tile(G.heads, 'Clean hits') +
    tile(tm, win ? 'Clear time' : 'Time survived') +
    tile(
      typeof diffNow === 'function' ? diffNow().label : 'Normal',
      'Difficulty',
      false,
      typeof loadDiffId === 'function' && loadDiffId() === 'mayhem',
    );
  $('bestLine').textContent =
    'Wave ' +
    Math.max(G.wave, 1) +
    '  ·  ' +
    (typeof diffNow === 'function' ? diffNow().label : 'Normal') +
    '  ·  Best score ' +
    fmt(best);
  $('newBest').classList.toggle('on', G.score > prevBest && G.score > 0);
  showScreen('over');
  if (typeof refreshOverShare === 'function') refreshOverShare();
  if (document.exitPointerLock && document.pointerLockElement) document.exitPointerLock();
}
$('againBtn').addEventListener('click', () => {
  if (G.won) startGame();
  else restartLevel();
});
$('resumeBtn').addEventListener('click', () => resumeGame());
$('pRestartBtn').addEventListener('click', () => {
  if (state === 'paused') restartLevel();
});
renderer.domElement.addEventListener('click', () => {
  if (typeof ensureAudioRunning === 'function') ensureAudioRunning(true);
  if (state === 'playing' && document.pointerLockElement !== renderer.domElement) lockPointer();
});
renderer.domElement.addEventListener('pointerdown', () => {
  if (typeof ensureAudioRunning === 'function') ensureAudioRunning(true);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    const resultsOn = typeof RES !== 'undefined' && RES.on;
    if (state === 'playing' && !G.cine && !G.ending && !resultsOn) pauseGame();
    return;
  }
  if (typeof ensureAudioRunning === 'function') ensureAudioRunning(true);
});
addEventListener('focus', () => {
  if (typeof ensureAudioRunning === 'function') ensureAudioRunning(true);
});
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== renderer.domElement && state === 'playing') pauseGame();
});
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
    e.preventDefault();
  if (state === 'over') {
    if (e.code === 'KeyR' || e.code === 'Enter' || e.code === 'NumpadEnter') {
      if (G.won) startGame();
      else restartLevel();
    } else if (e.code === 'KeyM' || e.code === 'Escape') quitToTitle();
    return;
  }
  if (state === 'playing') {
    if (typeof ensureAudioRunning === 'function' && A.ctx && A.ctx.state !== 'running')
      ensureAudioRunning(true);
    if (e.code === 'KeyR') startReload();
    if (e.code === 'KeyQ') selectWeapon((gun.sw ? gun.sw.to : gun.idx) + (e.shiftKey ? -1 : 1));
    const m = /^Digit([1-9])$/.exec(e.code);
    if (m && +m[1] <= WDEF.length) selectWeapon(+m[1] - 1);
    if (
      e.code === 'KeyP' ||
      (e.code === 'Escape' && document.pointerLockElement !== renderer.domElement)
    )
      pauseGame();
    if (RES.on && (e.code === 'Enter' || e.code === 'NumpadEnter')) continueResults();
  } else if (
    state === 'paused' &&
    (e.code === 'KeyP' ||
      (e.code === 'Escape' &&
        performance.now() - pausedAt > 300 &&
        !$('settings').classList.contains('show')))
  )
    resumeGame();
  if (e.code === 'KeyM') {
    A.muted = !A.muted;
    if (A.master) A.master.gain.value = A.muted ? 0 : PREF.vol;
    toast(A.muted ? 'SOUND OFF' : 'SOUND ON');
  }
});
addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  mouseDown = false;
  adsHeld = false;
});
addEventListener('mousemove', (e) => {
  if (state !== 'playing' || document.pointerLockElement !== renderer.domElement) return;
  const sens =
      (0.0022 * PREF.sens * Math.tan((camera.fov * Math.PI) / 360)) /
      Math.tan((37.5 * Math.PI) / 180),
    mx = clamp(e.movementX || 0, -300, 300),
    my = clamp(e.movementY || 0, -300, 300);
  player.yaw -= mx * sens;
  player.pitch = clamp(player.pitch - my * sens * (PREF.invertY ? -1 : 1), -1.5, 1.5);
  mouseDX += mx;
  mouseDY += my;
});
addEventListener('mousedown', (e) => {
  if (typeof ensureAudioRunning === 'function' && A.ctx && A.ctx.state !== 'running')
    ensureAudioRunning(true);
  if (state !== 'playing') return;
  if (e.button === 0) {
    mouseDown = true;
    gun.queued = true;
    gun.queuedT = 0.25;
  }
  if (e.button === 2) adsHeld = true;
});
addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDown = false;
  if (e.button === 2) adsHeld = false;
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener(
  'wheel',
  (e) => {
    if (state !== 'playing' || Math.abs(e.deltaY) < 1) return;
    selectWeapon((gun.sw ? gun.sw.to : gun.idx) + (e.deltaY > 0 ? 1 : -1));
  },
  { passive: true },
);
// ================= HUD =================
const hud = {
  waveLbl: $('waveLbl'),
  score: $('scoreVal'),
  wave: $('waveVal'),
  waveInfo: $('waveInfo'),
  hpFill: $('hpFill'),
  hp: $('hpVal'),
  mag: $('magVal'),
  res: $('resVal'),
  dmg: $('dmg'),
  low: $('lowhp'),
  hint: $('hint'),
  cross: $('crosshair'),
  hit: $('hitmarker'),
  banner: $('banner'),
  popup: $('popup'),
  toast: $('toast'),
  name: $('wpnName'),
  mode: $('wpnMode'),
  list: $('wlist'),
};
let bannerT = 0,
  hitT = 0,
  popT = 0,
  toastT = 0;
const last = {};
function banner(big, small) {
  $('bannerBig').textContent = big;
  $('bannerSmall').textContent = small || '';
  hud.banner.style.opacity = '1';
  bannerT = 3.2;
}
function showHit(kill) {
  hud.hit.classList.toggle('kill', !!kill);
  hud.hit.style.opacity = '1';
  hitT = kill ? 0.3 : 0.14;
}
function addScore(p, label) {
  G.score += p;
  if (label) {
    hud.popup.textContent = label;
    hud.popup.style.opacity = '1';
    popT = 0.9;
  }
}
function toast(t) {
  hud.toast.textContent = t;
  hud.toast.style.opacity = '1';
  toastT = 1.8;
}
function setText(el, key, v) {
  if (last[key] !== v) {
    last[key] = v;
    el.textContent = v;
  }
}
function updateWeaponList() {
  hud.list.innerHTML = WDEF.map(
    (w, i) =>
      `<div data-i="${i}" class="${i === gun.idx ? 'on' : ''}"><b>${w.key}</b>${w.short}<i style="background:${w.color};box-shadow:0 0 8px ${w.color}"></i></div>`,
  ).join('');
  hud.name.textContent = curW().name;
  hud.mode.textContent = curW().mode;
  last.wl = null;
}
function updateHUD(dt) {
  const w = curW(),
    st = w.st;
  setText(hud.score, 'score', String(G.score).padStart(6, '0'));
  setText(hud.wave, 'wave', String(Math.max(G.wave, 1)));
  const remaining = G.toSpawn + enemies.length;
  setText(
    hud.waveInfo,
    'wi',
    G.boss
      ? boss && !boss.dead && boss.state !== 'dying'
        ? 'FINAL BOSS' + (remaining > 1 ? '  ·  ' + (remaining - 1) + ' DISPLAYS' : '')
        : 'DEFEATED'
      : G.bossPending > 0
        ? 'FINAL BOSS INCOMING'
        : G.intermission > 0
          ? 'NEXT WAVE IN ' + Math.ceil(G.intermission)
          : G.startDelay > 0
            ? 'STAND BY'
            : remaining + ' MANNEQUINS LEFT',
  );
  setText(hud.waveLbl, 'wl2', 'Level ' + Math.max(G.level, 1) + '  ·  Wave');
  if ($('diffHud') && typeof diffNow === 'function') {
    const lab = diffNow().label;
    if ($('diffHud').textContent !== lab) {
      $('diffHud').textContent = lab;
      $('diffHud').classList.toggle('mayhem', loadDiffId() === 'mayhem');
    }
  }
  const hp = Math.ceil(player.health);
  if (last.hp !== hp) {
    last.hp = hp;
    hud.hp.textContent = hp;
    hud.hpFill.style.width = hp + '%';
    hud.hpFill.style.background =
      hp > 50
        ? 'linear-gradient(90deg,#3ff0ff,#7affd4)'
        : hp > 25
          ? 'linear-gradient(90deg,#ffd84a,#ffb020)'
          : 'linear-gradient(90deg,#ff3fb4,#a66bff)';
  }
  hud.low.style.opacity = player.health < 35 ? String(0.5 + 0.4 * Math.sin(G.time * 6)) : '0';
  if (typeof updateLowHealthAudio === 'function') updateLowHealthAudio();
  setText(hud.mag, 'mag', String(st.mag));
  setText(hud.res, 'res', String(st.res));
  setText(hud.name, 'wn', w.name);
  if (last.wc !== w.id) {
    last.wc = w.id;
    $('ammo').style.setProperty('--wc', w.color);
  }
  setText(hud.mode, 'wm', w.mode);
  const key = WDEF.map((x) => (x.st.mag + x.st.res === 0 ? 1 : 0)).join('');
  if (last.wl !== key) {
    last.wl = key;
    hud.list.childNodes.forEach(
      (d, i) => d.classList && d.classList.toggle('empty', key[i] === '1'),
    );
  }
  hud.list.childNodes.forEach((d, i) => d.classList && d.classList.toggle('on', i === gun.idx));
  let hint = '';
  if (gun.reloading) hint = 'RECHARGING';
  else if (st.mag === 0 && st.res === 0) hint = 'CELLS DEPLETED · SWITCH WEAPON';
  else if (st.mag <= Math.max(1, Math.floor(w.mag * 0.25)) && w.mag > 1) hint = 'RELOAD';
  if (last.hint !== hint) {
    last.hint = hint;
    hud.hint.textContent = hint;
    hud.hint.style.opacity = hint ? '1' : '0';
    hud.hint.classList.toggle('blink', hint === 'RELOAD');
  }
  const hs = Math.hypot(player.vel.x, player.vel.z);
  hud.cross.style.setProperty(
    '--g',
    (6 + gun.bloom * 300 + hs * 1.4 + (player.onGround ? 0 : 8) + (w.pellets ? 16 : 0)).toFixed(1) +
      'px',
  );
  hud.cross.style.opacity = gun.ads > 0.6 || gun.sprint > 0.5 || (w.launcher && false) ? '0' : '1';
  if (bannerT > 0) {
    bannerT -= dt;
    if (bannerT <= 0) hud.banner.style.opacity = '0';
  }
  if (hitT > 0) {
    hitT -= dt;
    if (hitT <= 0) hud.hit.style.opacity = '0';
  }
  if (popT > 0) {
    popT -= dt;
    if (popT <= 0) hud.popup.style.opacity = '0';
  }
  if (toastT > 0) {
    toastT -= dt;
    if (toastT <= 0) hud.toast.style.opacity = '0';
  }
}
// ================= MINIMAP =================
const MM = { c: $('mmc'), R: 120, RANGE: 50, PPU: 3 };
MM.ctx = MM.c.getContext('2d');
MM.floorMap = (fl) => {
  const X0 = -126,
    Z0 = -130,
    W = 292,
    H = 260,
    [c, g] = mkc(W * MM.PPU, H * MM.PPU);
  MM.X0 = X0;
  MM.Z0 = Z0;
  MM.W = W;
  MM.H = H;
  const rect = (x0, x1, z0, z1, fill) => {
    g.fillStyle = fill;
    g.fillRect((x0 - X0) * MM.PPU, (z0 - Z0) * MM.PPU, (x1 - x0) * MM.PPU, (z1 - z0) * MM.PPU);
  };
  const fy = FLOORS[fl];
  if (fl === 0) {
    rect(WX0, FC_X, -WZ, WZ, 'rgba(150,160,150,0.20)');
    rect(FC_X, WX1, -WZ, WZ, 'rgba(160,150,130,0.22)');
    for (const w of WINGS)
      rect(
        w.c - WHW,
        w.c + WHW,
        Math.min(w.s * WZ, w.s * WZ1),
        Math.max(w.s * WZ, w.s * WZ1),
        'rgba(150,160,170,0.20)',
      );
    for (const r of ENDS.rooms)
      if (r.fl === 0) rect(r.x0, r.x1, r.z0, r.z1, 'rgba(170,160,180,0.24)');
  } else {
    rect(WX0, WX1, VZ, WZ, 'rgba(210,220,210,0.16)');
    rect(WX0, WX1, -WZ, -VZ, 'rgba(210,220,210,0.16)');
    rect(WX0, VX0, -VZ, VZ, 'rgba(210,220,210,0.16)');
    rect(VX1, WX1, -VZ, VZ, 'rgba(210,220,210,0.16)');
    for (const b of BRIDGES[fl] || []) rect(b[0], b[0] + 6, -VZ, VZ, 'rgba(210,220,210,0.16)');
    for (const w of WINGS) {
      const a = Math.min(w.s * WZ, w.s * WZE),
        b = Math.max(w.s * WZ, w.s * WZE),
        e0 = Math.min(w.s * WZE, w.s * WZ1),
        e1 = Math.max(w.s * WZE, w.s * WZ1);
      rect(w.c - WHW, w.c - WVH, a, b, 'rgba(210,220,210,0.16)');
      rect(w.c + WVH, w.c + WHW, a, b, 'rgba(210,220,210,0.16)');
      rect(w.c - WHW, w.c + WHW, e0, e1, 'rgba(210,220,210,0.16)');
    }
  }
  for (const s of solids) {
    const h = s.maxY - s.minY;
    if (s.maxY < fy - 0.6 + 0.01 && fl > 0) continue;
    if (s.minY > fy + 2.4 || s.maxY < fy + 0.4 || s.maxY - s.minY < 0.3) continue;
    if (s.ramp) rect(s.minX, s.maxX, s.minZ, s.maxZ, 'rgba(214,190,120,0.35)');
    else if (h > 2.2 && s.minY <= fy + 0.3)
      rect(
        s.minX,
        s.maxX,
        s.minZ,
        s.maxZ,
        h > 8 ? 'rgba(235,238,230,0.9)' : 'rgba(190,200,190,0.55)',
      );
    else if (s.minY <= fy + 0.3 && h > 0.2)
      rect(s.minX, s.maxX, s.minZ, s.maxZ, 'rgba(160,175,165,0.5)');
  }
  g.fillStyle = 'rgba(230,230,220,0.8)';
  g.font = 'bold 20px Arial Narrow, Arial';
  g.textAlign = 'center';
  if (fl === 0) {
    g.fillText('FOOD COURT', (CAR_X - X0) * MM.PPU, (-24 - Z0) * MM.PPU);
    g.fillText('ATRIUM', (FOUNT_X - X0) * MM.PPU, (-9 - Z0) * MM.PPU);
    for (const w of WINGS) g.fillText(w.anchor, (w.c - X0) * MM.PPU, (w.s * 118 - Z0) * MM.PPU);
  } else g.fillText('LEVEL ' + (fl + 1), (-86 - X0) * MM.PPU, (0 - Z0) * MM.PPU);
  for (const r of ENDS.rooms)
    if (r.fl === fl)
      g.fillText(
        r.kind === 'cinema' ? 'CINEMA 8' : r.name,
        ((r.sd === 'W' ? -100 : 140) - X0) * MM.PPU,
        (-14 - Z0) * MM.PPU,
      );
  return c;
};
MM.maps = [0, 1, 2].map(MM.floorMap);
MM.map = MM.maps[0];
function drawMinimap() {
  const g = MM.ctx,
    R = MM.R,
    k = R / MM.RANGE;
  g.clearRect(0, 0, R * 2, R * 2);
  g.save();
  g.beginPath();
  g.arc(R, R, R - 1, 0, 6.2832);
  g.clip();
  g.fillStyle = 'rgba(8,11,10,0.55)';
  g.fillRect(0, 0, R * 2, R * 2);
  g.save();
  g.translate(R, R);
  g.rotate(player.yaw);
  g.scale(k, k);
  g.translate(-player.pos.x, -player.pos.z);
  g.drawImage(MM.maps[nearFloor(player.pos.y)], MM.X0, MM.Z0, MM.W, MM.H);
  for (const p of pickups) {
    g.fillStyle = p.type === 'health' ? 'rgba(90,200,120,0.95)' : 'rgba(110,170,235,0.95)';
    const dx = p.g.position.x - player.pos.x,
      dz = p.g.position.z - player.pos.z;
    if (dx * dx + dz * dz < (MM.RANGE - 2) ** 2)
      g.fillRect(p.g.position.x - 0.8, p.g.position.z - 0.8, 1.6, 1.6);
  }
  for (const e of enemies) {
    let dx = e.pos.x - player.pos.x,
      dz = e.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz),
      other = Math.abs(e.pos.y - player.pos.y) > 2.5;
    let rad = other ? 1.4 : 2.0,
      a = other ? 0.55 : 1.0;
    if (d > MM.RANGE - 3) {
      const s = (MM.RANGE - 3) / d;
      dx *= s;
      dz *= s;
      rad *= 0.75;
      a *= 0.7;
    }
    g.fillStyle = `rgba(255,222,60,${a})`;
    g.beginPath();
    g.arc(player.pos.x + dx, player.pos.z + dz, rad, 0, 6.2832);
    g.fill();
  }
  g.restore();
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.beginPath();
  g.moveTo(R, R);
  g.arc(R, R, R - 2, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
  g.closePath();
  g.fill();
  g.fillStyle = '#f2f2e8';
  g.strokeStyle = 'rgba(0,0,0,0.8)';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(R, R - 9);
  g.lineTo(R + 6, R + 7);
  g.lineTo(R, R + 3);
  g.lineTo(R - 6, R + 7);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
  g.fillStyle = 'rgba(230,230,220,0.85)';
  g.font = 'bold 15px Arial Narrow, Arial';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('N', R + Math.sin(player.yaw) * (R - 12), R - Math.cos(player.yaw) * (R - 12));
}
// ================= LOOP =================
let manual = false,
  renderReq = false,
  lastT = performance.now(),
  emaDt = 0.016,
  qTimer = 0;
function applyQuality(q) {
  // 0 high, 1 medium, 2 low, 3 lowest (auto only); reversible
  q = clamp(q | 0, 0, 3);
  POST.quality = q;
  POST.bloom = q <= 1;
  POST.on = POST.ok && q <= 1;
  const pr = q === 0 ? PR : q === 3 ? Math.min(PR, 0.8) : Math.min(PR, 1);
  if (Math.abs(renderer.getPixelRatio() - pr) > 1e-3) {
    renderer.setPixelRatio(pr);
    renderer.setSize(innerWidth, innerHeight);
    resizePost();
  }
  const sh = q <= 2;
  if (renderer.shadowMap.enabled !== sh) {
    renderer.shadowMap.enabled = sh;
    scene.traverse((o) => {
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        ms.forEach((m) => (m.needsUpdate = true));
      }
    });
  }
}
function doRender() {
  renderFrame(G.time);
}
function frame() {
  requestAnimationFrame(frame);
  if (manual) {
    if (renderReq) {
      renderReq = false;
      doRender();
    }
    return;
  }
  const now = performance.now(),
    real = (now - lastT) / 1000;
  lastT = now;
  emaDt += (Math.min(real, 0.25) - emaDt) * 0.05;
  step(Math.min(real, 0.05));
  if (state === 'playing' && !window.__noAutoQ && PREF.quality === 'auto') {
    qTimer += real;
    if (qTimer > 4) {
      qTimer = 0;
      if (emaDt > 1 / 22 && POST.quality < 3) applyQuality(POST.quality + 1);
    }
  }
}
function step(dt, noRender) {
  G.time += dt;
  paUpdate(dt);
  colossusUpdate(dt);
  updateSpray(dt);
  updateBlenderFountain(dt, G.time);
  updateMotes(dt, player.pos);
  updateVolumetrics(dt, G.time);
  if (carousel) carousel.rotation.y += dt * 0.25;
  if (state === 'playing') {
    G.played += dt;
    if (G.cine) bossCine(dt);
    else if (G.ending) bossEnding(dt);
    else {
      updatePlayer(dt);
      updateGun(dt);
    }
    if (G.cine || G.ending) {
      drawWeapon = false;
      SCOPE_EL.style.display = 'none';
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      if (!e.dead) e.update(dt);
    }
    separateMannequins();
    if (!G.cine) collidePlayerMannequins();
    updateWaves(dt);
    updatePickups(dt);
    updateNades(dt);
    if (typeof updateBeta === 'function') updateBeta(dt);
    updateHUD(dt);
    drawMinimap();
    updateLights(dt, G.time, player.pos);
  } else if (state === 'title') {
    // menu backdrop: a slow aerial drift over the food-court atrium at night (carousel, three balcony rings, a few mannequins)
    const t = G.time;
    camera.position.set(
      103 + Math.sin(t * 0.043) * 5,
      11.6 + Math.sin(t * 0.071) * 0.7,
      16 + Math.sin(t * 0.05) * 2.2,
    );
    camera.lookAt(89 + Math.sin(t * 0.037) * 4, 3.3, -1.5 + Math.sin(t * 0.061) * 2.5);
    if (camera.fov !== 58) {
      camera.fov = 58;
      camera.updateProjectionMatrix();
    }
    drawWeapon = false;
    for (const e of enemies) e.update(dt);
    updateLights(dt, G.time, camera.position);
  } else if (state === 'intro') {
    introUpdate(dt);
  } else if (state === 'over') {
    updateLights(dt, G.time, player.pos);
  }
  if (state !== 'paused') {
    updateDebris(dt);
    updateParticles(dt);
    updateBooms(dt);
  }
  if (state === 'paused' || state === 'over') drawWeapon = false;
  polishStep(dt);
  if (noRender) return;
  doRender();
}
function refreshBest() {
  const b = getBest();
  $('bestTitle').textContent = b ? 'Best score  ' + b.toLocaleString('en-US') : '';
}
refreshBest();
function spawnTitleDisplay() {
  // a few mannequins standing around the food-court floor, in view of the menu camera
  G.wave = 1;
  let n = 0;
  for (let k = 0; k < 90 && n < 9; k++) {
    const x = 80 + ((k * 37) % 22),
      z = ((k * 53) % 20) - 9;
    if (Math.hypot(x - CAR_X, z) < 8 || blocked(x, z, 0, 1.9, 0.55)) continue;
    const e = spawnEnemy(true, [x, 0, z]);
    if (e) {
      e.wakeTimer = 1e9;
      e.wakeDist = 0;
      n++;
    }
  }
  G.wave = 0;
}
spawnTitleDisplay();
updateWeaponList();
camera.position.set(103, 11.6, 16);
camera.lookAt(89, 3.3, -1.5);
camera.fov = 58;
camera.updateProjectionMatrix();
frame();
// Debug / test hooks. They are published on window.__game only when the page is opened with ?debug (see 09_ui.js),
// so the live game does not expose its internals.
const DEBUG_MODE = new URLSearchParams(location.search).has('debug');
const debugApi = {
  VOL,
  BOSS_DEF: BOSS,
  skipEnding,
  GLOVES,
  MAP_STORES,
  ENDS,
  endsWallAudit,
  ATTR,
  END_NAMES,
  updateCarousel,
  FOUNT_X,
  WX0,
  WX1,
  startGame,
  pauseGame,
  resumeGame,
  restartLevel,
  snapshotLevel,
  lockPointer,
  damagePlayer,
  PLAYER_DAMAGE_SCALE,
  get levelSnap() {
    return G.levelSnap;
  },
  step,
  doRender,
  applyQuality,
  selectWeapon,
  startReload,
  explode,
  fire: () => fire(curW(), curW().st),
  get state() {
    return state;
  },
  player,
  gun,
  enemies,
  G,
  keys,
  WDEF,
  solids,
  levelMeshes,
  nades,
  pickups,
  camera,
  scene,
  POST,
  M,
  get matBright() {
    return matBright;
  },
  A,
  renderer,
  LIGHTS,
  FIX,
  SFX,
  set manual(v) {
    manual = v;
  },
  get manual() {
    return manual;
  },
  requestRender() {
    renderReq = true;
  },
  set showcase(v) {
    showcase = v;
  },
  setMouse(d, a) {
    mouseDown = d;
    adsHeld = !!a;
    if (d) {
      gun.queued = true;
      gun.queuedT = 0.25;
    }
  },
  aimAt(x, y, z) {
    const dx = x - player.pos.x,
      dy = y - (player.pos.y + EYE),
      dz = z - player.pos.z;
    player.yaw = Math.atan2(-dx, -dz);
    player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  },
  rayLevel(a, b) {
    const d = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
      L = d.length();
    raycaster.set(new V3(...a), d.normalize());
    raycaster.far = L;
    const h = raycaster.intersectObjects(levelMeshes, false);
    return h.length ? h[0].distance : -1;
  },
  spawnAt(x, y, z, o) {
    const e = spawnEnemy(false, [x, y, z], o && o.type);
    if (e) {
      e.state = 'frozen';
      e.wakeTimer = 1e9;
      e.wakeDist = 0;
      if (o && o.hp) e.hp = e.maxHp = o.hp;
      if (o && o.shielded) e.shielded = true;
      if (e.type === 'big' || e.type === 'elite' || e.shielded) {
        e.shield = e.maxHp * (e.type === 'big' || e.type === 'elite' ? 0.28 : 0.35);
        if (e.shielded) e.shield = Math.max(e.shield, e.maxHp * 0.35);
        if (!e.shieldMesh) e.addShieldRing();
        if (e.shieldMesh) e.shieldMesh.visible = true;
      }
    }
    return e;
  },
  gameOver: () => gameOver(),
  victory,
  startWave,
  startBoss,
  get boss() {
    return boss;
  },
  BOSS,
  BOSS_PH,
  BOSS_TRAILER_S,
  BOSS_WAVES,
  BOSS_MINION_CAP,
  bossFx,
  FINAL_WAVE,
  levelOf,
  LEVELS,
  SPAWNS,
  DISPLAY,
  TREES,
  TREE_TOPS,
  TREE_R,
  TREE_H,
  TREE_CANOPY_R,
  TREE_CANOPY_Y,
  KIOSKS,
  PHOTO_BOOTHS,
  DISPLAY_CAR,
  get PA() {
    return PA;
  },
  playPA,
  stopPA,
  paScript,
  paUpdate,
  paWaveCleared,
  paLevelStart,
  paBoss,
  get CPX() {
    return CPX;
  },
  get CPX_LINES() {
    return CPX_LINES;
  },
  colossusUpdate,
  paQueue,
  navPath,
  blocked,
  groundAt,
  FLOORS,
  START,
  CONNS,
  BRIDGES,
  WINGS,
  WING_DIM: { WHW, WVH, WZ, WZE, WZ1 },
  get MERGE_STATS() {
    return MERGE_STATS;
  },
  get DCULL() {
    return [DCULL.length, DCULL_N];
  },
  collidePlayerMannequins,
  PICK_SPOTS,
  WM,
  wScene,
  wCamera,
  vm,
  wFlash,
  drawW(v) {
    drawWeapon = v;
  },
  RAILS,
  SLABS,
  SIGN_MESHES,
  auditSigns,
  CAR_X,
  CAR_R,
  bossPropHit,
  resolveBossMove,
  unstickBoss,
  isLargeBossProp,
  bossNavPath,
  bossBlockedAt,
  isOverpassCell,
  bossFitsLevel,
  BOSS_R,
  BOSS_H,
  BOSS_NAV_R,
  BOSS_WALK,
  pointInSolidProj,
  segmentSolidProj,
  RAIL_VIS_H,
  mmCanvas: MM.c,
  heavy() {
    return { solids: solids.length, meshes: levelMeshes.length, fix: FIX.length };
  },
};
